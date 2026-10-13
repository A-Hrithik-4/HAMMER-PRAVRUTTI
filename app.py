"""
HAMMER 2026 — Cyber Intelligence Escape Room
Flask backend.

Security philosophy:
Assume players can Inspect Element / View Source / open DevTools.
=> All progression logic + all answers live server-side, here.
=> The frontend (HTML/CSS/JS) only renders and animates.
"""

import os
import hmac
from datetime import datetime
from functools import wraps

from flask import (
    Flask,
    render_template,
    request,
    redirect,
    url_for,
    session,
    jsonify,
    g,
)

from utils.db import get_db, init_db, now_iso, set_team_level
from utils.validation import (
    LEVEL_ROUTES,
    TOTAL_LEVELS,
    check_level_answer,
    check_step_answer,
    check_level5_sequence,
    check_boss_all_answers,
)


app = Flask(__name__)

# Initialize database schemas automatically on startup
with app.app_context():
    init_db()

# =========================================================
# SESSION / SECURITY CONFIGURATION
# =========================================================
app.config["SECRET_KEY"] = os.environ.get(
    "SECRET_KEY",
    "local-development-secret-key"
)
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_SECURE"] = os.environ.get(
    "RENDER",
    ""
).lower() == "true"

# =========================================================
# EVENT ACCESS GATE
# =========================================================
EVENT_ACCESS_PASSWORD = os.environ.get(
    "EVENT_ACCESS_PASSWORD",
    "access_hammer_monisha_2644"
)

# =========================================================
# ADMIN CONFIGURATION
# =========================================================
ADMIN_PASSWORD = os.environ.get(
    "ADMIN_PASSWORD",
    "forgot_password_twice"
)
MAX_TEAM_NAME_LEN = 30

EVENT_NOT_STARTED = "not_started"
EVENT_RUNNING = "running"
EVENT_PAUSED = "paused"
EVENT_ENDED = "ended"


# =========================================================
# GLOBAL EVENT ACCESS GATE
# =========================================================
@app.before_request
def require_event_access():
    """
    Prevent anyone without the event clearance code from
    accessing the escape room.
    Only the access page and static assets are public.
    """
    allowed_endpoints = {
        "event_access",
        "static",
    }
    if request.endpoint is None:
        return None
    if request.endpoint in allowed_endpoints:
        return None
    if session.get("event_access_granted"):
        return None
    return redirect(url_for("event_access"))


# =========================================================
# EVENT ACCESS ROUTE
# =========================================================
@app.route("/access", methods=["GET", "POST"])
def event_access():
    if session.get("event_access_granted"):
        return redirect(url_for("register"))
    error = None
    if request.method == "POST":
        entered_code = request.form.get("access_code", "").strip()
        if hmac.compare_digest(entered_code, EVENT_ACCESS_PASSWORD):
            session["event_access_granted"] = True
            return redirect(url_for("register"))
        error = "ACCESS DENIED: Invalid Event Clearance Key."
    return render_template("event_access.html", error=error)


# =========================================================
# HELPERS
# =========================================================
def get_event_state():
    conn = get_db()
    row = conn.execute("SELECT * FROM event_state WHERE id = 1").fetchone()
    conn.close()
    return row


def event_elapsed_seconds(state):
    """Return elapsed event time excluding paused time."""
    if not state or not state["event_start_time"]:
        return 0

    start = datetime.fromisoformat(state["event_start_time"])
    total_paused = state["total_paused_seconds"] or 0

    if state["status"] == EVENT_PAUSED and state["paused_at"]:
        paused_at = datetime.fromisoformat(state["paused_at"])
        elapsed = (paused_at - start).total_seconds() - total_paused
        return max(0, elapsed)

    if state["status"] == EVENT_ENDED:
        try:
            ended_at = state["ended_at"]
        except (KeyError, IndexError):
            ended_at = None

        if ended_at:
            ended = datetime.fromisoformat(ended_at)
            elapsed = (ended - start).total_seconds() - total_paused
            return max(0, elapsed)

    now = datetime.utcnow()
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
    """Ensure the player has a valid team session."""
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
    """Ensure the host/admin is authenticated."""
    @wraps(f)
    def wrapper(*args, **kwargs):
        if not session.get("is_admin"):
            return redirect(url_for("admin_login"))
        return f(*args, **kwargs)

    return wrapper


def team_public_dict(team, state=None):
    """Safe team representation for admin/live-monitoring APIs."""
    current_level = team["current_level"]

    if current_level > TOTAL_LEVELS or team["status"] == "completed":
        level_label = "Finished"
    elif current_level == TOTAL_LEVELS:
        level_label = "Final Boss"
    else:
        level_label = f"Level {current_level}"

    return {
        "team_id": team["team_id"],
        "team_name": team["team_name"],
        "current_level": current_level,
        "level_label": level_label,
        "status": team["status"],
        "frozen": bool(team["frozen"]),
        "completion_time": team["completion_time"],
        "created_at": team["created_at"],
    }


def update_team_level(team_id, level):
    """Safely update a team's level."""
    level = int(level)
    if level < 0 or level > TOTAL_LEVELS + 1:
        return False

    conn = get_db()
    now_str = now_iso()
    if level >= TOTAL_LEVELS + 1:
        conn.execute(
            """
            UPDATE teams
            SET current_level = ?,
                level_reached_at = ?,
                status = 'completed',
                frozen = 0,
                completion_time = ?
            WHERE team_id = ?
            """,
            (level, now_str, now_str, team_id),
        )
    else:
        conn.execute(
            """
            UPDATE teams
            SET current_level = ?,
                level_reached_at = ?,
                status = 'playing',
                frozen = 0,
                completion_time = NULL
            WHERE team_id = ?
            """,
            (level, now_str, team_id),
        )
    conn.commit()
    conn.close()
    return True


def _route_for_level(level_num, team):
    if team["status"] == "completed" or level_num > TOTAL_LEVELS:
        return url_for("victory")
    if level_num == 0:
        return url_for("level0")
    if level_num == TOTAL_LEVELS:
        return url_for("boss_view")
    return url_for("level_view", level_num=level_num)


def _gate_or_none(team, state):
    if state["status"] == EVENT_NOT_STARTED:
        return redirect(url_for("waiting"))
    if team["status"] == "completed":
        return redirect(url_for("victory"))
    return None


# =========================================================
# REGISTRATION
# =========================================================
@app.route("/", methods=["GET", "POST"])
def register():
    if request.method == "GET":
        team_id = session.get("team_id")
        if team_id:
            team = get_team_by_id(team_id)
            if team:
                state = get_event_state()
                if state["status"] == EVENT_NOT_STARTED:
                    return redirect(url_for("waiting"))
                return redirect(_route_for_level(team["current_level"], team))

    if request.method == "POST":
        team_name = request.form.get("team_name", "").strip()

        if not team_name:
            return render_template("register.html", error="Team name is required.")

        if len(team_name) > MAX_TEAM_NAME_LEN:
            return render_template(
                "register.html",
                error=f"Team name must be {MAX_TEAM_NAME_LEN} characters or fewer.",
            )

        existing = get_team_by_name(team_name)
        if existing:
            if session.get("team_id") == existing["team_id"]:
                return redirect(_route_for_level(existing["current_level"], existing))
            return render_template(
                "register.html",
                error="That team name is already taken. Please choose a unique team name.",
            )

        conn = get_db()
        now_str = now_iso()
        try:
            conn.execute(
                """
                INSERT INTO teams (team_name, current_level, status, frozen, created_at, level_reached_at)
                VALUES (?, 0, 'registered', 0, ?, ?)
                """,
                (team_name, now_str, now_str),
            )
            conn.commit()
        except Exception:
            conn.close()
            return render_template(
                "register.html",
                error="That team name is already taken. Please choose a unique team name.",
            )

        new_team = conn.execute(
            "SELECT * FROM teams WHERE team_name = ?", (team_name,)
        ).fetchone()
        conn.close()

        session["team_id"] = new_team["team_id"]
        state = get_event_state()

        if state["status"] == EVENT_NOT_STARTED:
            return redirect(url_for("waiting"))

        if state["status"] == EVENT_ENDED:
            return render_template("register.html", error="The event has already ended.")

        return redirect(url_for("level0"))

    return render_template("register.html", error=None)


# =========================================================
# WAITING ROOM
# =========================================================
@app.route("/waiting")
@require_team
def waiting():
    state = get_event_state()
    if state["status"] != EVENT_NOT_STARTED:
        return redirect(_route_for_level(g.team["current_level"], g.team))
    return render_template("waiting.html", team=g.team)


@app.route("/api/waiting-status")
@require_team
def waiting_status():
    state = get_event_state()
    return jsonify({
        "started": state["status"] != EVENT_NOT_STARTED,
        "ended": state["status"] == EVENT_ENDED,
    })


@app.route("/api/team-status")
@require_team
def team_status():
    state = get_event_state()
    team = get_team_by_id(g.team["team_id"])
    return jsonify({
        "paused": state["status"] == EVENT_PAUSED,
        "ended": state["status"] == EVENT_ENDED,
        "frozen": bool(team["frozen"]) if team else False,
        "current_level": team["current_level"] if team else 0,
        "completed": (team["status"] == "completed" if team else False),
    })


# =========================================================
# LEVEL 0 — THE COMMON SENSE PROTOCOL
# =========================================================
@app.route("/level/0")
@require_team
def level0():
    state = get_event_state()
    gate = _gate_or_none(g.team, state)
    if gate:
        return gate

    if state["status"] == EVENT_ENDED:
        return render_template(
            "levels/level0.html",
            team=g.team,
            paused=False,
            frozen=bool(g.team["frozen"]),
            ended=True,
        )

    if g.team["current_level"] != 0:
        return redirect(_route_for_level(g.team["current_level"], g.team))

    return render_template(
        "levels/level0.html",
        team=g.team,
        paused=state["status"] == EVENT_PAUSED,
        frozen=bool(g.team["frozen"]),
        ended=False,
    )


@app.route("/level/0/begin", methods=["POST"])
@require_team
def level0_begin():
    state = get_event_state()
    if state["status"] != EVENT_RUNNING or g.team["frozen"]:
        return jsonify({"ok": False}), 403

    if g.team["current_level"] == 0:
        set_team_level(g.team["team_id"], 1)

    return jsonify({
        "ok": True,
        "next": url_for("level_view", level_num=1),
    })


# =========================================================
# LEVEL 2 DECOY ERROR & PENALTY ROUTE
# =========================================================
@app.route("/error")
@require_team
def fake_error():
    state = get_event_state()
    gate = _gate_or_none(g.team, state)
    if gate:
        return gate

    return render_template("error.html", team=g.team)


@app.route("/error/penalty")
@require_team
def error_penalty():
    """Resets team back to Level 0 (DO NOT CLICK HERE trap)."""
    set_team_level(g.team["team_id"], 0)
    return redirect(url_for("level0"))


# =========================================================
# LEVELS 1-5
# =========================================================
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
        return redirect(url_for("boss_view"))

    if level_num > g.team["current_level"]:
        return redirect(_route_for_level(g.team["current_level"], g.team))

    # Level 2 decoy page handler
    if level_num == 2:
        return render_template(
            "levels/level2.html",
            team=g.team,
            paused=state["status"] == EVENT_PAUSED,
            frozen=bool(g.team["frozen"]),
            ended=state["status"] == EVENT_ENDED,
        )

    template = f"levels/level{level_num}.html"
    return render_template(
        template,
        team=g.team,
        paused=state["status"] == EVENT_PAUSED,
        frozen=bool(g.team["frozen"]),
        ended=state["status"] == EVENT_ENDED,
    )


# Specific Level 2 filename routes
@app.route("/level/2/clues-are-not-here")
@app.route("/level/2/clues_are_not_here.html")
@app.route("/level/2/clues_are_not_here")
@app.route("/level/2/clues-are-not-here.html")
@require_team
def level2_decoy():
    state = get_event_state()
    gate = _gate_or_none(g.team, state)
    if gate:
        return gate
    if g.team["current_level"] < 2:
        return redirect(_route_for_level(g.team["current_level"], g.team))
    return render_template(
        "levels/level2_decoy.html",
        team=g.team,
        paused=state["status"] == EVENT_PAUSED,
        frozen=bool(g.team["frozen"]),
        ended=state["status"] == EVENT_ENDED,
    )


@app.route("/level/2/clues-are-here")
@app.route("/level/2/clues_are_here.html")
@app.route("/level/2/clues_are_here")
@app.route("/level/2/clues-are-here.html")
@require_team
def level2_clues_redirect():
    return redirect(url_for("level2_remove_me"))


@app.route("/level/2/remove_me")
@require_team
def level2_remove_me():
    state = get_event_state()
    gate = _gate_or_none(g.team, state)
    if gate:
        return gate
    if g.team["current_level"] < 2:
        return redirect(_route_for_level(g.team["current_level"], g.team))
    return render_template(
        "levels/level2_real.html",
        team=g.team,
        paused=state["status"] == EVENT_PAUSED,
        frozen=bool(g.team["frozen"]),
        ended=state["status"] == EVENT_ENDED,
    )


@app.route("/level/3/9")
@app.route("/level/3/09")
@require_team
def level3_clue():
    state = get_event_state()
    gate = _gate_or_none(g.team, state)
    if gate:
        return gate
    if g.team["current_level"] < 3:
        return redirect(_route_for_level(g.team["current_level"], g.team))
    return render_template(
        "levels/level3.html",
        team=g.team,
        clue_unlocked=True,
        paused=state["status"] == EVENT_PAUSED,
        frozen=bool(g.team["frozen"]),
        ended=state["status"] == EVENT_ENDED,
    )


@app.route("/level/<int:level_num>/<path:answer>")
@require_team
def level_answer(level_num, answer):
    state = get_event_state()
    gate = _gate_or_none(g.team, state)
    if gate:
        return gate

    if state["status"] in (EVENT_PAUSED, EVENT_ENDED) or g.team["frozen"]:
        return redirect(url_for("level_view", level_num=g.team["current_level"]))

    if level_num != g.team["current_level"] or level_num not in LEVEL_ROUTES:
        return render_template("levels/not_found.html"), 404

    # Level 3 clue mechanic: entering 9 shows -7 shuffle instead of skipping to Level 4
    if level_num == 3 and answer.strip() in ("9", "09"):
        return redirect(url_for("level3_clue"))

    if check_level_answer(level_num, answer):
        next_level = level_num + 1
        set_team_level(g.team["team_id"], next_level)

        # Level 1 completion mechanic: sends player to /error as per Blueprint!
        if level_num == 1:
            return redirect(url_for("fake_error"))

        if next_level == TOTAL_LEVELS:
            return redirect(url_for("boss_view"))
        return redirect(url_for("level_view", level_num=next_level))

    return render_template("levels/not_found.html"), 404


@app.route("/level/<int:level_num>/verify-step", methods=["POST"])
@require_team
def verify_level_step(level_num):
    state = get_event_state()
    if state["status"] in (EVENT_PAUSED, EVENT_ENDED):
        return jsonify({"ok": False, "reason": "event_not_running"}), 403

    if g.team["frozen"]:
        return jsonify({"ok": False, "reason": "frozen"}), 403

    if level_num != g.team["current_level"]:
        return jsonify({"ok": False, "reason": "wrong_level"}), 403

    data = request.get_json(silent=True) or {}
    step_id = data.get("step_id")
    raw_answer = data.get("answer", "")

    if not step_id:
        return jsonify({"ok": False, "reason": "missing_step_id"}), 400

    if level_num == 3:
        clean_ans = str(raw_answer).strip()
        if clean_ans in ("9", "09", "9 runs", "9runs"):
            return jsonify({"ok": True})
        else:
            # TRAP: Any answer other than 9 resets team to Level 0 with ZERO hint!
            set_team_level(g.team["team_id"], 0)
            return jsonify({"ok": False, "redirect": url_for("level0")})

    if level_num == 4 and step_id in ("final", "passkey"):
        correct = check_step_answer(level_num, step_id, raw_answer)
        if correct:
            set_team_level(g.team["team_id"], 5)
            return jsonify({"ok": True, "redirect": url_for("level_view", level_num=5)})
        return jsonify({"ok": False})

    correct = check_step_answer(level_num, step_id, raw_answer)
    return jsonify({"ok": correct})


# =========================================================
# LEVEL 5 — SEQUENCE VERIFICATION
# =========================================================
@app.route("/level/5/verify-sequence", methods=["POST"])
@require_team
def verify_level5_sequence():
    state = get_event_state()
    if state["status"] != EVENT_RUNNING:
        return jsonify({"ok": False, "reason": "event_not_running"}), 403

    if g.team["frozen"]:
        return jsonify({"ok": False, "reason": "frozen"}), 403

    if g.team["current_level"] != 5:
        return jsonify({"ok": False, "reason": "wrong_level"}), 403

    data = request.get_json(silent=True) or {}
    sequence = data.get("sequence", [])

    if check_level5_sequence(sequence):
        # Unlocks Level 6 (Final Boss)
        set_team_level(g.team["team_id"], TOTAL_LEVELS)
        return jsonify({
            "ok": True,
            "redirect": url_for("boss_view")
        })

    return jsonify({"ok": False, "reason": "sequence_mismatch"})


# =========================================================
# FINAL BOSS (LEVEL 6)
# =========================================================
@app.route("/level/boss")
@require_team
def boss_view():
    state = get_event_state()
    gate = _gate_or_none(g.team, state)
    if gate:
        return gate

    if g.team["current_level"] != TOTAL_LEVELS:
        return redirect(_route_for_level(g.team["current_level"], g.team))

    return render_template(
        "levels/boss.html",
        team=g.team,
        paused=state["status"] == EVENT_PAUSED,
        frozen=bool(g.team["frozen"]),
        ended=state["status"] == EVENT_ENDED,
    )


@app.route("/level/boss/verify", methods=["POST"])
@require_team
def boss_verify():
    state = get_event_state()
    if state["status"] != EVENT_RUNNING:
        return jsonify({"ok": False, "reason": "event_not_running"}), 403

    if g.team["frozen"]:
        return jsonify({"ok": False, "reason": "frozen"}), 403

    if g.team["current_level"] != TOTAL_LEVELS:
        return jsonify({"ok": False, "reason": "wrong_level"}), 403

    submitted = request.get_json(silent=True) or {}

    # Verify all 4 credentials simultaneously
    if check_boss_all_answers(submitted):
        # Genuine victory!
        conn = get_db()
        now_str = now_iso()
        conn.execute(
            """
            UPDATE teams
            SET current_level = ?,
                level_reached_at = ?,
                status = 'completed',
                completion_time = ?
            WHERE team_id = ?
            """,
            (TOTAL_LEVELS + 1, now_str, now_str, g.team["team_id"]),
        )
        conn.commit()
        conn.close()
        return jsonify({
            "ok": True,
            "redirect": url_for("victory")
        })

    # Incorrect payload -> redirected to Fake Victory trap screen!
    return jsonify({
        "ok": False,
        "redirect": url_for("fake_victory")
    })


# =========================================================
# FAKE VICTORY SCREEN (THE REPELLING BUTTON TRAP)
# =========================================================
@app.route("/fake-victory")
@require_team
def fake_victory():
    state = get_event_state()
    gate = _gate_or_none(g.team, state)
    if gate:
        return gate

    return render_template("fake_victory.html", team=g.team)


# =========================================================
# GENUINE VICTORY SCREEN
# =========================================================
@app.route("/victory")
@require_team
def victory():
    if g.team["status"] != "completed":
        return redirect(_route_for_level(g.team["current_level"], g.team))

    return render_template("victory.html", team=g.team)


# =========================================================
# ADMIN LOGIN & DASHBOARD
# =========================================================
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


# =========================================================
# ADMIN — LIVE MONITORING API
# =========================================================
@app.route("/admin/api/teams")
@require_admin
def admin_api_teams():
    conn = get_db()
    rows = conn.execute("SELECT * FROM teams ORDER BY created_at ASC").fetchall()
    conn.close()

    state = get_event_state()
    teams = [team_public_dict(team, state) for team in rows]

    finished_count = sum(1 for team in rows if team["status"] == "completed")
    frozen_count = sum(1 for team in rows if team["frozen"])
    playing_count = sum(
        1 for team in rows if team["status"] == "playing" and not team["frozen"]
    )

    return jsonify({
        "event_status": state["status"],
        "elapsed_seconds": event_elapsed_seconds(state),
        "teams": teams,
        "stats": {
            "total": len(rows),
            "playing": playing_count,
            "frozen": frozen_count,
            "completed": finished_count,
        },
    })


# =========================================================
# ADMIN — EVENT CONTROLS
# =========================================================
@app.route("/admin/start", methods=["POST"])
@require_admin
def admin_start():
    state = get_event_state()
    if state["status"] == EVENT_RUNNING:
        return jsonify({"ok": False, "reason": "already_running"}), 400
    if state["status"] == EVENT_ENDED:
        return jsonify({"ok": False, "reason": "event_already_ended"}), 400

    conn = get_db()
    conn.execute(
        """
        UPDATE event_state
        SET status = 'running',
            event_start_time = ?,
            paused_at = NULL,
            total_paused_seconds = 0
        WHERE id = 1
        """,
        (now_iso(),),
    )
    conn.execute("UPDATE teams SET status = 'playing' WHERE status = 'registered'")
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/admin/pause", methods=["POST"])
@require_admin
def admin_pause():
    state = get_event_state()
    if state["status"] != EVENT_RUNNING:
        return jsonify({"ok": False, "reason": "event_not_running"}), 400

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
    if state["status"] != EVENT_PAUSED:
        return jsonify({"ok": False, "reason": "event_not_paused"}), 400

    conn = get_db()
    pause_duration = 0
    if state["paused_at"]:
        paused_at = datetime.fromisoformat(state["paused_at"])
        pause_duration = (datetime.utcnow() - paused_at).total_seconds()

    new_total = (state["total_paused_seconds"] or 0) + pause_duration
    conn.execute(
        """
        UPDATE event_state
        SET status = 'running',
            paused_at = NULL,
            total_paused_seconds = ?
        WHERE id = 1
        """,
        (new_total,),
    )
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/admin/end", methods=["POST"])
@require_admin
def admin_end():
    state = get_event_state()
    if state["status"] not in (EVENT_RUNNING, EVENT_PAUSED):
        return jsonify({"ok": False, "reason": "event_not_active"}), 400

    conn = get_db()
    ended_at = now_iso()
    try:
        conn.execute(
            "UPDATE event_state SET status = 'ended', ended_at = ? WHERE id = 1",
            (ended_at,),
        )
    except Exception:
        conn.execute("UPDATE event_state SET status = 'ended' WHERE id = 1")
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/admin/reset", methods=["POST"])
@require_admin
def admin_reset():
    conn = get_db()
    conn.execute("DELETE FROM teams")
    try:
        conn.execute(
            """
            UPDATE event_state
            SET status = 'not_started',
                event_start_time = NULL,
                paused_at = NULL,
                total_paused_seconds = 0,
                ended_at = NULL
            WHERE id = 1
            """
        )
    except Exception:
        conn.execute(
            """
            UPDATE event_state
            SET status = 'not_started',
                event_start_time = NULL,
                paused_at = NULL,
                total_paused_seconds = 0
            WHERE id = 1
            """
        )
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/admin/team/<int:team_id>/reset", methods=["POST"])
@require_admin
def admin_reset_team(team_id):
    team = get_team_by_id(team_id)
    if not team:
        return jsonify({"ok": False, "reason": "team_not_found"}), 404

    conn = get_db()
    conn.execute(
        """
        UPDATE teams
        SET current_level = 0,
            status = 'playing',
            frozen = 0,
            completion_time = NULL
        WHERE team_id = ?
        """,
        (team_id,),
    )
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "team_id": team_id, "level": 0})


@app.route("/admin/team/<int:team_id>/force-level", methods=["POST"])
@require_admin
def admin_force_team_level(team_id):
    team = get_team_by_id(team_id)
    if not team:
        return jsonify({"ok": False, "reason": "team_not_found"}), 404

    data = request.get_json(silent=True) or {}
    raw_level = data.get("level")
    try:
        level = int(raw_level)
    except (TypeError, ValueError):
        return jsonify({"ok": False, "reason": "invalid_level"}), 400

    if level < 0 or level > TOTAL_LEVELS + 1:
        return jsonify({
            "ok": False,
            "reason": "level_out_of_range",
            "allowed_min": 0,
            "allowed_max": TOTAL_LEVELS + 1,
        }), 400

    success = update_team_level(team_id, level)
    if not success:
        return jsonify({"ok": False, "reason": "update_failed"}), 500

    return jsonify({"ok": True, "team_id": team_id, "level": level})


@app.route("/admin/team/<int:team_id>/freeze", methods=["POST"])
@require_admin
def admin_freeze(team_id):
    team = get_team_by_id(team_id)
    if not team:
        return jsonify({"ok": False, "reason": "team_not_found"}), 404

    conn = get_db()
    conn.execute(
        "UPDATE teams SET frozen = 1, status = 'frozen' WHERE team_id = ?",
        (team_id,),
    )
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.route("/admin/team/<int:team_id>/unfreeze", methods=["POST"])
@require_admin
def admin_unfreeze(team_id):
    team = get_team_by_id(team_id)
    if not team:
        return jsonify({"ok": False, "reason": "team_not_found"}), 404

    restored_status = "completed" if team["current_level"] > TOTAL_LEVELS else "playing"
    conn = get_db()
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
    team = get_team_by_id(team_id)
    if not team:
        return jsonify({"ok": False, "reason": "team_not_found"}), 404

    conn = get_db()
    conn.execute("DELETE FROM teams WHERE team_id = ?", (team_id,))
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


# =========================================================
# LEADERBOARD
# =========================================================
@app.route("/leaderboard")
def leaderboard_page():
    return render_template("leaderboard.html", total_levels=TOTAL_LEVELS)


def format_seconds_hhmmss(seconds):
    if seconds is None:
        return "00:00:00"
    s = int(max(0, seconds))
    h = s // 3600
    m = (s % 3600) // 60
    sec = s % 60
    return f"{h:02d}:{m:02d}:{sec:02d}"


def compute_team_time(team, state):
    if not state:
        return "00:00:00"
    try:
        start_str = state["event_start_time"]
    except Exception:
        start_str = None

    if not start_str:
        return "00:00:00"

    try:
        start = datetime.fromisoformat(start_str)
        try:
            total_paused = state["total_paused_seconds"] or 0
        except Exception:
            total_paused = 0

        # Completed team: elapsed time from start to completion
        status = team["status"] if "status" in team.keys() else ""
        completion_time = team["completion_time"] if "completion_time" in team.keys() else None

        if status == "completed" and completion_time:
            finish = datetime.fromisoformat(completion_time)
            secs = max(0, (finish - start).total_seconds() - total_paused)
            return format_seconds_hhmmss(secs)

        # In-progress team on level > 0: milestone time when they reached current level
        current_level = team["current_level"] if "current_level" in team.keys() else 0
        level_reached_at = team["level_reached_at"] if "level_reached_at" in team.keys() else None

        if current_level > 0 and level_reached_at:
            reached = datetime.fromisoformat(level_reached_at)
            secs = max(0, (reached - start).total_seconds() - total_paused)
            return format_seconds_hhmmss(secs)

        return "00:00:00"
    except Exception:
        return "00:00:00"


@app.route("/api/leaderboard")
def api_leaderboard():
    conn = get_db()
    rows = conn.execute("SELECT * FROM teams").fetchall()
    conn.close()

    state = get_event_state()
    finished = [team for team in rows if team["status"] == "completed"]
    playing = [team for team in rows if team["status"] != "completed"]

    finished.sort(key=lambda team: team["completion_time"] or "")
    
    def get_fcfs_sort_key(team):
        lvl = team["current_level"] if "current_level" in team.keys() else 0
        lvl_time = ""
        if "level_reached_at" in team.keys() and team["level_reached_at"]:
            lvl_time = team["level_reached_at"]
        elif "created_at" in team.keys() and team["created_at"]:
            lvl_time = team["created_at"]
        return (-lvl, lvl_time)

    playing.sort(key=get_fcfs_sort_key)

    ranked = finished + playing
    data = []
    for index, team in enumerate(ranked, start=1):
        data.append({
            "rank": index,
            "team_name": team["team_name"],
            "current_level": min(team["current_level"], TOTAL_LEVELS),
            "status": team["status"],
            "completion_time": team["completion_time"],
            "time_formatted": compute_team_time(team, state),
        })

    return jsonify({
        "event_status": state["status"],
        "elapsed_seconds": event_elapsed_seconds(state),
        "teams": data,
    })


# =========================================================
# ERROR HANDLING
# =========================================================
@app.errorhandler(404)
def not_found(e):
    return render_template("levels/not_found.html"), 404


@app.errorhandler(500)
def server_error(e):
    return render_template("error.html"), 500


# =========================================================
# APPLICATION ENTRYPOINT
# =========================================================
if __name__ == "__main__":
    init_db()
    app.run(
        debug=True,
        host="0.0.0.0",
        port=5000,
    )