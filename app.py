"""
IPL Cyber Intelligence — Escape Room
Flask backend.

Security philosophy (Phase 4, Rule 15):
Assume players can Inspect Element / View Source / open DevTools.
=> All progression logic + all answers live server-side, here.
=> The frontend (HTML/CSS/JS) only renders and animates.
"""

from datetime import datetime, timedelta
from functools import wraps

from flask import (
    Flask, render_template, request, redirect, url_for,
    session, jsonify, g
)

from utils.db import get_db, init_db, now_iso, set_team_level
from utils.validation import (
    LEVEL_ROUTES, CHAMPIONS_ARCHIVE, CHAMPIONS_ARCHIVE_DISPLAY_ORDER,
    TOTAL_LEVELS, check_level_answer, check_step_answer, check_champions_archive,
    normalize_answer,
)

app = Flask(__name__)
app.config["SECRET_KEY"] = "ipl-cyber-intel-secret-key-change-in-prod"

ADMIN_PASSWORD = "auction2026"  # host-only password for the locked dashboard

MAX_TEAM_NAME_LEN = 30


# ---------------------------------------------------------------------------
# Small helpers
# ---------------------------------------------------------------------------

def get_event_state():
    conn = get_db()
    row = conn.execute("SELECT * FROM event_state WHERE id = 1").fetchone()
    conn.close()
    return row


def event_elapsed_seconds(state):
    """Seconds elapsed since event start, minus any paused time."""
    if not state or not state["event_start_time"]:
        return 0
    start = datetime.fromisoformat(state["event_start_time"])
    now = datetime.utcnow()
    total_paused = state["total_paused_seconds"] or 0
    if state["status"] == "paused" and state["paused_at"]:
        # freeze the clock at the moment it was paused
        paused_at = datetime.fromisoformat(state["paused_at"])
        elapsed = (paused_at - start).total_seconds() - total_paused
    else:
        elapsed = (now - start).total_seconds() - total_paused
    return max(0, elapsed)


def get_team_by_id(team_id):
    conn = get_db()
    row = conn.execute("SELECT * FROM teams WHERE team_id = ?", (team_id,)).fetchone()
    conn.close()
    return row


def get_team_by_name(name):
    conn = get_db()
    row = conn.execute("SELECT * FROM teams WHERE team_name = ?", (name,)).fetchone()
    conn.close()
    return row


def require_team(f):
    """Route protection: does this team have an active session?"""
    @wraps(f)
    def wrapper(*args, **kwargs):
        team_id = session.get("team_id")
        if not team_id:
            return redirect(url_for("register"))
        team = get_team_by_id(team_id)
        if not team:
            session.clear()
            return redirect(url_for("register"))
        g.team = team
        return f(*args, **kwargs)
    return wrapper


def require_admin(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        if not session.get("is_admin"):
            return redirect(url_for("admin_login"))
        return f(*args, **kwargs)
    return wrapper


def team_public_dict(team, state):
    """Shape a team row for leaderboard / admin JSON responses."""
    return {
        "team_id": team["team_id"],
        "team_name": team["team_name"],
        "current_level": team["current_level"],
        "status": team["status"],
        "frozen": bool(team["frozen"]),
        "completion_time": team["completion_time"],
    }


# ---------------------------------------------------------------------------
# Registration
# ---------------------------------------------------------------------------

@app.route("/", methods=["GET", "POST"])
def register():
    if request.method == "GET":
        team_id = session.get("team_id")
        if team_id:
            team = get_team_by_id(team_id)
            if team:
                state = get_event_state()
                if state["status"] == "not_started":
                    return redirect(url_for("waiting"))
                return redirect(_route_for_level(team["current_level"], team))

    if request.method == "POST":
        team_name = request.form.get("team_name", "").strip()

        if not team_name:
            return render_template("register.html", error="Team name is required.")
        if len(team_name) > MAX_TEAM_NAME_LEN:
            return render_template(
                "register.html",
                error=f"Team name must be {MAX_TEAM_NAME_LEN} characters or fewer."
            )

        existing = get_team_by_name(team_name)
        if existing:
            if session.get("team_id") == existing["team_id"]:
                return redirect(_route_for_level(existing["current_level"], existing))
            return render_template(
                "register.html",
                error="That team name is already taken. Please choose a unique team name."
            )

        conn = get_db()
        try:
            conn.execute(
                """
                INSERT INTO teams (team_name, current_level, status, frozen, created_at)
                VALUES (?, 0, 'registered', 0, ?)
                """,
                (team_name, now_iso()),
            )
            conn.commit()
        except Exception:
            conn.close()
            return render_template("register.html", error="That team name is taken.")

        new_team = conn.execute(
            "SELECT * FROM teams WHERE team_name = ?", (team_name,)
        ).fetchone()
        conn.close()

        session["team_id"] = new_team["team_id"]

        state = get_event_state()
        if state["status"] == "not_started":
            return redirect(url_for("waiting"))
        # Late registration -> straight into Level 0
        return redirect(url_for("level_view", level_num=0))

    return render_template("register.html", error=None)


def _route_for_level(level_num, team):
    if team["status"] == "completed":
        return url_for("victory")
    return url_for("level_view", level_num=level_num)


# ---------------------------------------------------------------------------
# Waiting Room
# ---------------------------------------------------------------------------

@app.route("/waiting")
@require_team
def waiting():
    state = get_event_state()
    if state["status"] != "not_started":
        return redirect(_route_for_level(g.team["current_level"], g.team))
    return render_template("waiting.html", team=g.team)


@app.route("/api/waiting-status")
@require_team
def waiting_status():
    """Polled by waiting.html so teams auto-advance the moment host starts."""
    state = get_event_state()
    return jsonify({"started": state["status"] != "not_started"})


@app.route("/api/team-status")
@require_team
def team_status():
    """
    Polled by every level page so Global Pause / Freeze take effect
    immediately without requiring a manual refresh.
    """
    state = get_event_state()
    team = get_team_by_id(g.team["team_id"])
    return jsonify({
        "paused": state["status"] == "paused",
        "frozen": bool(team["frozen"]) if team else False,
        "current_level": team["current_level"] if team else 0,
        "completed": team["status"] == "completed" if team else False,
    })


# ---------------------------------------------------------------------------
# Level access guard
# ---------------------------------------------------------------------------

def _gate_or_none(team, state):
    """
    Returns a redirect response if the team should NOT be looking at
    whatever level they're requesting right now (frozen/paused/wrong
    unlock state is handled per-route), else None.
    """
    if state["status"] == "not_started":
        return redirect(url_for("waiting"))
    if team["status"] == "completed":
        return redirect(url_for("victory"))
    return None


# ---------------------------------------------------------------------------
# Level 0 (no puzzle — onboarding only)
# ---------------------------------------------------------------------------

@app.route("/level/0")
@require_team
def level0():
    state = get_event_state()
    gate = _gate_or_none(g.team, state)
    if gate:
        return gate
    if g.team["current_level"] != 0:
        return redirect(_route_for_level(g.team["current_level"], g.team))
    return render_template(
        "levels/level0.html",
        team=g.team,
        paused=(state["status"] == "paused"),
        frozen=bool(g.team["frozen"]),
    )


@app.route("/level/0/begin", methods=["POST"])
@require_team
def level0_begin():
    """'Begin Mission' click — advances Level 0 -> Level 1. No puzzle here."""
    state = get_event_state()
    if state["status"] != "running" or g.team["frozen"]:
        return jsonify({"ok": False}), 403
    if g.team["current_level"] == 0:
        conn = get_db()
        conn.execute(
            "UPDATE teams SET current_level = 1 WHERE team_id = ?",
            (g.team["team_id"],),
        )
        conn.commit()
        conn.close()
    return jsonify({"ok": True, "next": url_for("level_view", level_num=1)})


# ---------------------------------------------------------------------------
# Levels 1-6 (single-answer levels, answer entered in the URL bar)
# ---------------------------------------------------------------------------

@app.route("/level/<int:level_num>")
@require_team
def level_view(level_num):
    state = get_event_state()
    gate = _gate_or_none(g.team, state)
    if gate:
        return gate

    if level_num < 0 or level_num > TOTAL_LEVELS:
        return render_template("levels/not_found.html"), 404

    if level_num == 0:
        return redirect(url_for("level0"))
    if level_num == TOTAL_LEVELS:
        return redirect(url_for("level7"))

    # Route Protection: only your current level (or below) may be viewed.
    if level_num > g.team["current_level"]:
        return redirect(_route_for_level(g.team["current_level"], g.team))

    template = f"levels/level{level_num}.html"
    return render_template(
        template,
        team=g.team,
        paused=(state["status"] == "paused"),
        frozen=bool(g.team["frozen"]),
    )


@app.route("/level/<int:level_num>/<path:answer>")
@require_team
def level_answer(level_num, answer):
    state = get_event_state()
    gate = _gate_or_none(g.team, state)
    if gate:
        return gate

    if state["status"] == "paused":
        return redirect(url_for("level_view", level_num=g.team["current_level"]))
    if g.team["frozen"]:
        return redirect(url_for("level_view", level_num=g.team["current_level"]))

    # Players may only submit an answer for the level they are CURRENTLY on.
    if level_num != g.team["current_level"] or level_num not in LEVEL_ROUTES:
        return render_template("levels/not_found.html"), 404

    if check_level_answer(level_num, answer):
        conn = get_db()
        conn.execute(
            "UPDATE teams SET current_level = ? WHERE team_id = ?",
            (level_num + 1, g.team["team_id"]),
        )
        conn.commit()
        conn.close()
        return redirect(url_for("level_view", level_num=level_num + 1))

    # Wrong answer: the website never confirms or denies via messaging —
    # it simply looks like an unknown terminal.
    return render_template("levels/not_found.html"), 404


@app.route("/level/<int:level_num>/verify-step", methods=["POST"])
@require_team
def verify_level_step(level_num):
    state = get_event_state()
    if state["status"] == "paused" or g.team["frozen"]:
        return jsonify({"ok": False, "reason": "paused_or_frozen"}), 403

    if level_num != g.team["current_level"]:
        return jsonify({"ok": False, "reason": "wrong_level"}), 403

    data = request.get_json(silent=True) or {}
    step_id = data.get("step_id")
    raw_answer = data.get("answer", "")

    if not step_id:
        return jsonify({"ok": False, "reason": "missing_step_id"}), 400

    correct = check_step_answer(level_num, step_id, raw_answer)

    # Level 4, Question 1 is a small numeric answer that a team could
    # otherwise just brute-force by guessing. A wrong answer here demotes
    # the team back to Level 1 server-side (not just a client redirect) so
    # /level/1/<answer> actually accepts their next submission.
    if not correct and level_num == 4 and step_id == "q1":
        set_team_level(g.team["team_id"], 1)
        return jsonify({
            "ok": False,
            "reason": "q1_penalty",
            "redirect": url_for("level_view", level_num=1),
        })

    return jsonify({"ok": correct})


# ---------------------------------------------------------------------------
# Level 7 — Champions Archive (final level, all-or-nothing)
# ---------------------------------------------------------------------------

@app.route("/level/7")
@require_team
def level7():
    state = get_event_state()
    gate = _gate_or_none(g.team, state)
    if gate:
        return gate
    if g.team["current_level"] != 7:
        return redirect(_route_for_level(g.team["current_level"], g.team))

    years = CHAMPIONS_ARCHIVE_DISPLAY_ORDER
    return render_template(
        "levels/level7.html",
        team=g.team,
        years=years,
        paused=(state["status"] == "paused"),
        frozen=bool(g.team["frozen"]),
    )


@app.route("/level/7/verify", methods=["POST"])
@require_team
def level7_verify():
    state = get_event_state()
    if state["status"] != "running":
        return jsonify({"ok": False, "reason": "not_running"}), 403
    if g.team["frozen"]:
        return jsonify({"ok": False, "reason": "frozen"}), 403
    if g.team["current_level"] != 7:
        return jsonify({"ok": False, "reason": "wrong_level"}), 403

    submitted = request.get_json(silent=True) or {}
    success = check_champions_archive(submitted)

    if success:
        conn = get_db()
        conn.execute(
            """
            UPDATE teams
            SET current_level = 8, status = 'completed', completion_time = ?
            WHERE team_id = ?
            """,
            (now_iso(), g.team["team_id"]),
        )
        conn.commit()
        conn.close()
        return jsonify({"ok": True, "redirect": url_for("victory")})

    return jsonify({"ok": False, "reason": "incorrect"})


# ---------------------------------------------------------------------------
# Victory
# ---------------------------------------------------------------------------

@app.route("/victory")
@require_team
def victory():
    if g.team["status"] != "completed":
        return redirect(_route_for_level(g.team["current_level"], g.team))
    return render_template("victory.html", team=g.team)


# ---------------------------------------------------------------------------
# Admin dashboard
# ---------------------------------------------------------------------------

@app.route("/admin/login", methods=["GET", "POST"])
def admin_login():
    error = None
    if request.method == "POST":
        if request.form.get("password") == ADMIN_PASSWORD:
            session["is_admin"] = True
            return redirect(url_for("admin_dashboard"))
        error = "Incorrect password."
    return render_template("admin_login.html", error=error)


@app.route("/admin")
@require_admin
def admin_dashboard():
    state = get_event_state()
    return render_template("admin.html", state=state)


@app.route("/admin/logout")
def admin_logout():
    session.pop("is_admin", None)
    return redirect(url_for("admin_login"))


@app.route("/admin/api/teams")
@require_admin
def admin_api_teams():
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM teams ORDER BY created_at ASC"
    ).fetchall()
    conn.close()
    state = get_event_state()
    return jsonify({
        "event_status": state["status"],
        "elapsed_seconds": event_elapsed_seconds(state),
        "teams": [team_public_dict(t, state) for t in rows],
    })


@app.route("/admin/start", methods=["POST"])
@require_admin
def admin_start():
    conn = get_db()
    conn.execute(
        "UPDATE event_state SET status = 'running', event_start_time = ? WHERE id = 1",
        (now_iso(),),
    )
    # Everyone currently in the waiting room moves to Level 0.
    conn.execute(
        "UPDATE teams SET status = 'playing' WHERE status = 'registered'"
    )
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/admin/pause", methods=["POST"])
@require_admin
def admin_pause():
    conn = get_db()
    conn.execute(
        "UPDATE event_state SET status = 'paused', paused_at = ? WHERE id = 1",
        (now_iso(),),
    )
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/admin/resume", methods=["POST"])
@require_admin
def admin_resume():
    state = get_event_state()
    conn = get_db()
    if state["status"] == "paused" and state["paused_at"]:
        paused_at = datetime.fromisoformat(state["paused_at"])
        pause_duration = (datetime.utcnow() - paused_at).total_seconds()
        new_total = (state["total_paused_seconds"] or 0) + pause_duration
        conn.execute(
            """
            UPDATE event_state
            SET status = 'running', paused_at = NULL, total_paused_seconds = ?
            WHERE id = 1
            """,
            (new_total,),
        )
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/admin/reset", methods=["POST"])
@require_admin
def admin_reset():
    conn = get_db()
    conn.execute("DELETE FROM teams")
    conn.execute(
        """
        UPDATE event_state
        SET status = 'not_started', event_start_time = NULL,
            paused_at = NULL, total_paused_seconds = 0
        WHERE id = 1
        """
    )
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/admin/team/<int:team_id>/freeze", methods=["POST"])
@require_admin
def admin_freeze(team_id):
    conn = get_db()
    conn.execute("UPDATE teams SET frozen = 1, status = 'frozen' WHERE team_id = ?", (team_id,))
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/admin/team/<int:team_id>/unfreeze", methods=["POST"])
@require_admin
def admin_unfreeze(team_id):
    conn = get_db()
    team = conn.execute("SELECT * FROM teams WHERE team_id = ?", (team_id,)).fetchone()
    restored_status = "completed" if team and team["current_level"] > TOTAL_LEVELS else "playing"
    conn.execute(
        "UPDATE teams SET frozen = 0, status = ? WHERE team_id = ?",
        (restored_status, team_id),
    )
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/admin/team/<int:team_id>/delete", methods=["POST"])
@require_admin
def admin_delete_team(team_id):
    conn = get_db()
    conn.execute("DELETE FROM teams WHERE team_id = ?", (team_id,))
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


# ---------------------------------------------------------------------------
# Leaderboard
# ---------------------------------------------------------------------------

@app.route("/leaderboard")
def leaderboard_page():
    return render_template("leaderboard.html", total_levels=TOTAL_LEVELS)


@app.route("/api/leaderboard")
def api_leaderboard():
    conn = get_db()
    rows = conn.execute("SELECT * FROM teams").fetchall()
    conn.close()
    state = get_event_state()

    finished = [t for t in rows if t["status"] == "completed"]
    playing = [t for t in rows if t["status"] != "completed"]

    finished.sort(key=lambda t: t["completion_time"] or "")
    playing.sort(key=lambda t: t["current_level"], reverse=True)

    ranked = finished + playing
    data = []
    for i, t in enumerate(ranked, start=1):
        data.append({
            "rank": i,
            "team_name": t["team_name"],
            "current_level": min(t["current_level"], TOTAL_LEVELS),
            "status": t["status"],
            "completion_time": t["completion_time"],
        })

    return jsonify({
        "event_status": state["status"],
        "elapsed_seconds": event_elapsed_seconds(state),
        "teams": data,
    })


# ---------------------------------------------------------------------------
# Error handling (Phase 4, Rule 12 + Phase 5, Rule 8)
# ---------------------------------------------------------------------------

@app.errorhandler(404)
def not_found(e):
    return render_template("levels/not_found.html"), 404


@app.errorhandler(500)
def server_error(e):
    return render_template("error.html"), 500


# ---------------------------------------------------------------------------

if __name__ == "__main__":
    init_db()
    app.run(debug=True, host="0.0.0.0", port=5000)
