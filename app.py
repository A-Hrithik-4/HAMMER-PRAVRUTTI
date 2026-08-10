"""
IPL Cyber Intelligence — Escape Room
Flask backend.

Security philosophy (Phase 4, Rule 15):
Assume players can Inspect Element / View Source / open DevTools.
=> All progression logic + all answers live server-side, here.
=> The frontend (HTML/CSS/JS) only renders and animates.
"""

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
    CHAMPIONS_ARCHIVE_DISPLAY_ORDER,
    TOTAL_LEVELS,
    check_level_answer,
    check_step_answer,
    check_champions_archive,
)


app = Flask(__name__)
app.config["SECRET_KEY"] = "ipl-cyber-intel-secret-key-change-in-prod"

ADMIN_PASSWORD = "auction2026"

MAX_TEAM_NAME_LEN = 30


# ===========================================================================
# EVENT STATE
# ===========================================================================

EVENT_NOT_STARTED = "not_started"
EVENT_RUNNING = "running"
EVENT_PAUSED = "paused"
EVENT_ENDED = "ended"


# ===========================================================================
# SMALL HELPERS
# ===========================================================================

def get_event_state():
    conn = get_db()
    row = conn.execute(
        "SELECT * FROM event_state WHERE id = 1"
    ).fetchone()
    conn.close()
    return row


def event_elapsed_seconds(state):
    """
    Returns the number of seconds the event has actually been running.

    Paused time is excluded.

    When the event is paused, ended, or otherwise stopped, the timer is
    frozen at the appropriate point.
    """

    if not state or not state["event_start_time"]:
        return 0

    start = datetime.fromisoformat(state["event_start_time"])
    total_paused = state["total_paused_seconds"] or 0

    # If currently paused, freeze the timer at paused_at.
    if state["status"] == EVENT_PAUSED and state["paused_at"]:
        paused_at = datetime.fromisoformat(state["paused_at"])
        elapsed = (
            paused_at - start
        ).total_seconds() - total_paused

        return max(0, elapsed)

    # If event has ended, use ended_at if the column exists.
    # This keeps the timer frozen at the moment End Event was pressed.
    if state["status"] == EVENT_ENDED:
        try:
            ended_at = state["ended_at"]
        except (KeyError, IndexError):
            ended_at = None

        if ended_at:
            ended = datetime.fromisoformat(ended_at)
            elapsed = (
                ended - start
            ).total_seconds() - total_paused

            return max(0, elapsed)

    now = datetime.utcnow()

    elapsed = (
        now - start
    ).total_seconds() - total_paused

    return max(0, elapsed)


def get_team_by_id(team_id):
    conn = get_db()
    row = conn.execute(
        "SELECT * FROM teams WHERE team_id = ?",
        (team_id,),
    ).fetchone()
    conn.close()
    return row


def get_team_by_name(name):
    conn = get_db()
    row = conn.execute(
        "SELECT * FROM teams WHERE team_name = ?",
        (name,),
    ).fetchone()
    conn.close()
    return row


def require_team(f):
    """
    Route protection:
    Ensures the player has a valid team session.
    """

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
    """
    Route protection for the host/admin dashboard.
    """

    @wraps(f)
    def wrapper(*args, **kwargs):
        if not session.get("is_admin"):
            return redirect(url_for("admin_login"))

        return f(*args, **kwargs)

    return wrapper


def team_public_dict(team, state=None):
    """
    Safe representation of a team for admin/live-monitoring APIs.
    """

    current_level = team["current_level"]

    if current_level > TOTAL_LEVELS:
        level_label = "Finished"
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
    """
    Safely update a team's level.

    Level 0-7 = active game levels.
    Level 8 = completed.
    """

    level = int(level)

    if level < 0 or level > TOTAL_LEVELS + 1:
        return False

    conn = get_db()

    if level == TOTAL_LEVELS + 1:
        conn.execute(
            """
            UPDATE teams
            SET current_level = ?,
                status = 'completed',
                frozen = 0,
                completion_time = ?
            WHERE team_id = ?
            """,
            (level, now_iso(), team_id),
        )
    else:
        conn.execute(
            """
            UPDATE teams
            SET current_level = ?,
                status = 'playing',
                frozen = 0,
                completion_time = NULL
            WHERE team_id = ?
            """,
            (level, team_id),
        )

    conn.commit()
    conn.close()

    return True


# ===========================================================================
# REGISTRATION
# ===========================================================================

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

                return redirect(
                    _route_for_level(
                        team["current_level"],
                        team
                    )
                )

    if request.method == "POST":

        team_name = request.form.get(
            "team_name",
            ""
        ).strip()

        if not team_name:
            return render_template(
                "register.html",
                error="Team name is required.",
            )

        if len(team_name) > MAX_TEAM_NAME_LEN:
            return render_template(
                "register.html",
                error=(
                    f"Team name must be "
                    f"{MAX_TEAM_NAME_LEN} characters or fewer."
                ),
            )

        existing = get_team_by_name(team_name)

        if existing:

            if session.get("team_id") == existing["team_id"]:
                return redirect(
                    _route_for_level(
                        existing["current_level"],
                        existing
                    )
                )

            return render_template(
                "register.html",
                error=(
                    "That team name is already taken. "
                    "Please choose a unique team name."
                ),
            )

        conn = get_db()

        try:

            conn.execute(
                """
                INSERT INTO teams
                (
                    team_name,
                    current_level,
                    status,
                    frozen,
                    created_at
                )
                VALUES (?, 0, 'registered', 0, ?)
                """,
                (
                    team_name,
                    now_iso(),
                ),
            )

            conn.commit()

        except Exception:

            conn.close()

            return render_template(
                "register.html",
                error="That team name is taken.",
            )

        new_team = conn.execute(
            """
            SELECT *
            FROM teams
            WHERE team_name = ?
            """,
            (team_name,),
        ).fetchone()

        conn.close()

        session["team_id"] = new_team["team_id"]

        state = get_event_state()

        if state["status"] == EVENT_NOT_STARTED:
            return redirect(url_for("waiting"))

        if state["status"] == EVENT_ENDED:
            return render_template(
                "register.html",
                error="The event has already ended.",
            )

        # Late registration -> Level 0
        return redirect(
            url_for(
                "level_view",
                level_num=0
            )
        )

    return render_template(
        "register.html",
        error=None
    )


def _route_for_level(level_num, team):

    if team["status"] == "completed":
        return url_for("victory")

    return url_for(
        "level_view",
        level_num=level_num
    )


# ===========================================================================
# WAITING ROOM
# ===========================================================================

@app.route("/waiting")
@require_team
def waiting():

    state = get_event_state()

    if state["status"] != EVENT_NOT_STARTED:

        if state["status"] == EVENT_ENDED:
            return redirect(
                _route_for_level(
                    g.team["current_level"],
                    g.team
                )
            )

        return redirect(
            _route_for_level(
                g.team["current_level"],
                g.team
            )
        )

    return render_template(
        "waiting.html",
        team=g.team
    )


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

    team = get_team_by_id(
        g.team["team_id"]
    )

    return jsonify({
        "paused": state["status"] == EVENT_PAUSED,
        "ended": state["status"] == EVENT_ENDED,
        "frozen": bool(team["frozen"]) if team else False,
        "current_level": team["current_level"] if team else 0,
        "completed": (
            team["status"] == "completed"
            if team else False
        ),
    })


# ===========================================================================
# LEVEL ACCESS GUARD
# ===========================================================================

def _gate_or_none(team, state):

    if state["status"] == EVENT_NOT_STARTED:
        return redirect(url_for("waiting"))

    if team["status"] == "completed":
        return redirect(url_for("victory"))

    return None


# ===========================================================================
# LEVEL 0
# ===========================================================================

@app.route("/level/0")
@require_team
def level0():

    state = get_event_state()

    gate = _gate_or_none(
        g.team,
        state
    )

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
        return redirect(
            _route_for_level(
                g.team["current_level"],
                g.team
            )
        )

    return render_template(
        "levels/level0.html",
        team=g.team,
        paused=(
            state["status"] == EVENT_PAUSED
        ),
        frozen=bool(g.team["frozen"]),
        ended=False,
    )


@app.route(
    "/level/0/begin",
    methods=["POST"]
)
@require_team
def level0_begin():

    state = get_event_state()

    if (
        state["status"] != EVENT_RUNNING
        or g.team["frozen"]
    ):
        return jsonify({
            "ok": False
        }), 403

    if g.team["current_level"] == 0:

        conn = get_db()

        conn.execute(
            """
            UPDATE teams
            SET current_level = 1,
                status = 'playing'
            WHERE team_id = ?
            """,
            (g.team["team_id"],),
        )

        conn.commit()
        conn.close()

    return jsonify({
        "ok": True,
        "next": url_for(
            "level_view",
            level_num=1
        )
    })


# ===========================================================================
# LEVELS 1-6
# ===========================================================================

@app.route("/level/<int:level_num>")
@require_team
def level_view(level_num):

    state = get_event_state()

    gate = _gate_or_none(
        g.team,
        state
    )

    if gate:
        return gate

    if level_num < 0 or level_num > TOTAL_LEVELS:
        return render_template(
            "levels/not_found.html"
        ), 404

    if level_num == 0:
        return redirect(
            url_for("level0")
        )

    if level_num == TOTAL_LEVELS:
        return redirect(
            url_for("level7")
        )

    if level_num > g.team["current_level"]:
        return redirect(
            _route_for_level(
                g.team["current_level"],
                g.team
            )
        )

    template = (
        f"levels/level{level_num}.html"
    )

    return render_template(
        template,
        team=g.team,
        paused=(
            state["status"] == EVENT_PAUSED
        ),
        frozen=bool(g.team["frozen"]),
        ended=(
            state["status"] == EVENT_ENDED
        ),
    )


@app.route(
    "/level/<int:level_num>/<path:answer>"
)
@require_team
def level_answer(level_num, answer):

    state = get_event_state()

    gate = _gate_or_none(
        g.team,
        state
    )

    if gate:
        return gate

    # No submissions after the event ends.
    if state["status"] in (
        EVENT_PAUSED,
        EVENT_ENDED,
    ):
        return redirect(
            url_for(
                "level_view",
                level_num=g.team["current_level"]
            )
        )

    if g.team["frozen"]:
        return redirect(
            url_for(
                "level_view",
                level_num=g.team["current_level"]
            )
        )

    if (
        level_num != g.team["current_level"]
        or level_num not in LEVEL_ROUTES
    ):
        return render_template(
            "levels/not_found.html"
        ), 404

    if check_level_answer(
        level_num,
        answer
    ):

        conn = get_db()

        conn.execute(
            """
            UPDATE teams
            SET current_level = ?
            WHERE team_id = ?
            """,
            (
                level_num + 1,
                g.team["team_id"],
            ),
        )

        conn.commit()
        conn.close()

        return redirect(
            url_for(
                "level_view",
                level_num=level_num + 1
            )
        )

    return render_template(
        "levels/not_found.html"
    ), 404


@app.route(
    "/level/<int:level_num>/verify-step",
    methods=["POST"]
)
@require_team
def verify_level_step(level_num):

    state = get_event_state()

    if state["status"] in (
        EVENT_PAUSED,
        EVENT_ENDED,
    ):
        return jsonify({
            "ok": False,
            "reason": "event_not_running"
        }), 403

    if g.team["frozen"]:
        return jsonify({
            "ok": False,
            "reason": "frozen"
        }), 403

    if level_num != g.team["current_level"]:
        return jsonify({
            "ok": False,
            "reason": "wrong_level"
        }), 403

    data = request.get_json(
        silent=True
    ) or {}

    step_id = data.get("step_id")
    raw_answer = data.get(
        "answer",
        ""
    )

    if not step_id:
        return jsonify({
            "ok": False,
            "reason": "missing_step_id"
        }), 400

    correct = check_step_answer(
        level_num,
        step_id,
        raw_answer
    )

    # Level 4 Q1 penalty.
    if (
        not correct
        and level_num == 4
        and step_id == "q1"
    ):

        set_team_level(
            g.team["team_id"],
            1
        )

        return jsonify({
            "ok": False,
            "reason": "q1_penalty",
            "redirect": url_for(
                "level_view",
                level_num=1
            ),
        })

    return jsonify({
        "ok": correct
    })


# ===========================================================================
# LEVEL 7 — CHAMPIONS ARCHIVE
# ===========================================================================

@app.route("/level/7")
@require_team
def level7():

    state = get_event_state()

    gate = _gate_or_none(
        g.team,
        state
    )

    if gate:
        return gate

    if g.team["current_level"] != 7:
        return redirect(
            _route_for_level(
                g.team["current_level"],
                g.team
            )
        )

    years = (
        CHAMPIONS_ARCHIVE_DISPLAY_ORDER
    )

    return render_template(
        "levels/level7.html",
        team=g.team,
        years=years,
        paused=(
            state["status"] == EVENT_PAUSED
        ),
        frozen=bool(g.team["frozen"]),
        ended=(
            state["status"] == EVENT_ENDED
        ),
    )


@app.route(
    "/level/7/verify",
    methods=["POST"]
)
@require_team
def level7_verify():

    state = get_event_state()

    if state["status"] != EVENT_RUNNING:
        return jsonify({
            "ok": False,
            "reason": "event_not_running"
        }), 403

    if g.team["frozen"]:
        return jsonify({
            "ok": False,
            "reason": "frozen"
        }), 403

    if g.team["current_level"] != 7:
        return jsonify({
            "ok": False,
            "reason": "wrong_level"
        }), 403

    submitted = request.get_json(
        silent=True
    ) or {}

    success = check_champions_archive(
        submitted
    )

    if success:

        conn = get_db()

        conn.execute(
            """
            UPDATE teams
            SET current_level = 8,
                status = 'completed',
                completion_time = ?
            WHERE team_id = ?
            """,
            (
                now_iso(),
                g.team["team_id"],
            ),
        )

        conn.commit()
        conn.close()

        return jsonify({
            "ok": True,
            "redirect": url_for(
                "victory"
            ),
        })

    return jsonify({
        "ok": False,
        "reason": "incorrect"
    })


# ===========================================================================
# VICTORY
# ===========================================================================

@app.route("/victory")
@require_team
def victory():

    if g.team["status"] != "completed":
        return redirect(
            _route_for_level(
                g.team["current_level"],
                g.team
            )
        )

    return render_template(
        "victory.html",
        team=g.team
    )


# ===========================================================================
# ADMIN LOGIN
# ===========================================================================

@app.route(
    "/admin/login",
    methods=["GET", "POST"]
)
def admin_login():

    error = None

    if request.method == "POST":

        if (
            request.form.get("password")
            == ADMIN_PASSWORD
        ):

            session["is_admin"] = True

            return redirect(
                url_for(
                    "admin_dashboard"
                )
            )

        error = "Incorrect password."

    return render_template(
        "admin_login.html",
        error=error
    )


@app.route("/admin")
@require_admin
def admin_dashboard():

    state = get_event_state()

    return render_template(
        "admin.html",
        state=state
    )


@app.route("/admin/logout")
def admin_logout():

    session.pop(
        "is_admin",
        None
    )

    return redirect(
        url_for("admin_login")
    )


# ===========================================================================
# ADMIN — LIVE MONITORING API
# ===========================================================================

@app.route("/admin/api/teams")
@require_admin
def admin_api_teams():

    conn = get_db()

    rows = conn.execute(
        """
        SELECT *
        FROM teams
        ORDER BY created_at ASC
        """
    ).fetchall()

    conn.close()

    state = get_event_state()

    teams = [
        team_public_dict(
            team,
            state
        )
        for team in rows
    ]

    finished_count = sum(
        1
        for team in rows
        if team["status"] == "completed"
    )

    frozen_count = sum(
        1
        for team in rows
        if team["frozen"]
    )

    playing_count = sum(
        1
        for team in rows
        if (
            team["status"] == "playing"
            and not team["frozen"]
        )
    )

    return jsonify({

        "event_status": state["status"],

        "elapsed_seconds":
            event_elapsed_seconds(state),

        "teams": teams,

        "stats": {
            "total": len(rows),
            "playing": playing_count,
            "frozen": frozen_count,
            "completed": finished_count,
        },
    })


# ===========================================================================
# ADMIN — START EVENT
# ===========================================================================

@app.route(
    "/admin/start",
    methods=["POST"]
)
@require_admin
def admin_start():

    state = get_event_state()

    # Do not restart an already-running event.
    if state["status"] == EVENT_RUNNING:
        return jsonify({
            "ok": False,
            "reason": "already_running"
        }), 400

    # Do not start again after ending.
    if state["status"] == EVENT_ENDED:
        return jsonify({
            "ok": False,
            "reason": "event_already_ended"
        }), 400

    conn = get_db()

    conn.execute(
        """
        UPDATE event_state
        SET
            status = 'running',
            event_start_time = ?,
            paused_at = NULL,
            total_paused_seconds = 0
        WHERE id = 1
        """,
        (now_iso(),),
    )

    # Teams still waiting become active.
    conn.execute(
        """
        UPDATE teams
        SET status = 'playing'
        WHERE status = 'registered'
        """
    )

    conn.commit()
    conn.close()

    return jsonify({
        "ok": True
    })


# ===========================================================================
# ADMIN — PAUSE EVENT
# ===========================================================================

@app.route(
    "/admin/pause",
    methods=["POST"]
)
@require_admin
def admin_pause():

    state = get_event_state()

    if state["status"] != EVENT_RUNNING:
        return jsonify({
            "ok": False,
            "reason": "event_not_running"
        }), 400

    conn = get_db()

    conn.execute(
        """
        UPDATE event_state
        SET
            status = 'paused',
            paused_at = ?
        WHERE id = 1
        """,
        (now_iso(),),
    )

    conn.commit()
    conn.close()

    return jsonify({
        "ok": True
    })


# ===========================================================================
# ADMIN — RESUME EVENT
# ===========================================================================

@app.route(
    "/admin/resume",
    methods=["POST"]
)
@require_admin
def admin_resume():

    state = get_event_state()

    if state["status"] != EVENT_PAUSED:
        return jsonify({
            "ok": False,
            "reason": "event_not_paused"
        }), 400

    conn = get_db()

    pause_duration = 0

    if state["paused_at"]:

        paused_at = datetime.fromisoformat(
            state["paused_at"]
        )

        pause_duration = (
            datetime.utcnow()
            - paused_at
        ).total_seconds()

    new_total = (
        state["total_paused_seconds"] or 0
    ) + pause_duration

    conn.execute(
        """
        UPDATE event_state
        SET
            status = 'running',
            paused_at = NULL,
            total_paused_seconds = ?
        WHERE id = 1
        """,
        (new_total,),
    )

    conn.commit()
    conn.close()

    return jsonify({
        "ok": True
    })


# ===========================================================================
# ADMIN — END EVENT
# ===========================================================================

@app.route(
    "/admin/end",
    methods=["POST"]
)
@require_admin
def admin_end():

    state = get_event_state()

    if state["status"] not in (
        EVENT_RUNNING,
        EVENT_PAUSED,
    ):
        return jsonify({
            "ok": False,
            "reason": "event_not_active"
        }), 400

    conn = get_db()

    # If the event is currently running, store the exact end time.
    ended_at = now_iso()

    # If the database already contains an ended_at column, this works.
    # The fallback below handles databases created before that column existed.
    try:

        conn.execute(
            """
            UPDATE event_state
            SET
                status = 'ended',
                ended_at = ?
            WHERE id = 1
            """,
            (ended_at,),
        )

    except Exception:

        conn.execute(
            """
            UPDATE event_state
            SET status = 'ended'
            WHERE id = 1
            """
        )

    conn.commit()
    conn.close()

    return jsonify({
        "ok": True
    })


# ===========================================================================
# ADMIN — RESET ENTIRE EVENT
# ===========================================================================

@app.route(
    "/admin/reset",
    methods=["POST"]
)
@require_admin
def admin_reset():

    conn = get_db()

    # Remove every team.
    conn.execute(
        "DELETE FROM teams"
    )

    # Reset event state.
    try:

        conn.execute(
            """
            UPDATE event_state
            SET
                status = 'not_started',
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
            SET
                status = 'not_started',
                event_start_time = NULL,
                paused_at = NULL,
                total_paused_seconds = 0
            WHERE id = 1
            """
        )

    conn.commit()
    conn.close()

    return jsonify({
        "ok": True
    })


# ===========================================================================
# ADMIN — RESET INDIVIDUAL TEAM
# ===========================================================================

@app.route(
    "/admin/team/<int:team_id>/reset",
    methods=["POST"]
)
@require_admin
def admin_reset_team(team_id):

    team = get_team_by_id(team_id)

    if not team:
        return jsonify({
            "ok": False,
            "reason": "team_not_found"
        }), 404

    conn = get_db()

    conn.execute(
        """
        UPDATE teams
        SET
            current_level = 0,
            status = ?,
            frozen = 0,
            completion_time = NULL
        WHERE team_id = ?
        """,
        (
            "playing",
            team_id,
        ),
    )

    conn.commit()
    conn.close()

    return jsonify({
        "ok": True,
        "team_id": team_id,
        "level": 0,
    })


# ===========================================================================
# ADMIN — FORCE TEAM TO LEVEL
# ===========================================================================

@app.route(
    "/admin/team/<int:team_id>/force-level",
    methods=["POST"]
)
@require_admin
def admin_force_team_level(team_id):

    team = get_team_by_id(team_id)

    if not team:
        return jsonify({
            "ok": False,
            "reason": "team_not_found"
        }), 404

    data = request.get_json(
        silent=True
    ) or {}

    raw_level = data.get("level")

    try:
        level = int(raw_level)
    except (
        TypeError,
        ValueError
    ):
        return jsonify({
            "ok": False,
            "reason": "invalid_level"
        }), 400

    # 0-7 = playable levels
    # 8 = completed
    if level < 0 or level > TOTAL_LEVELS + 1:
        return jsonify({
            "ok": False,
            "reason": "level_out_of_range",
            "allowed_min": 0,
            "allowed_max": TOTAL_LEVELS + 1,
        }), 400

    success = update_team_level(
        team_id,
        level
    )

    if not success:
        return jsonify({
            "ok": False,
            "reason": "update_failed"
        }), 500

    return jsonify({
        "ok": True,
        "team_id": team_id,
        "level": level,
    })


# ===========================================================================
# ADMIN — FREEZE TEAM
# ===========================================================================

@app.route(
    "/admin/team/<int:team_id>/freeze",
    methods=["POST"]
)
@require_admin
def admin_freeze(team_id):

    team = get_team_by_id(team_id)

    if not team:
        return jsonify({
            "ok": False,
            "reason": "team_not_found"
        }), 404

    conn = get_db()

    conn.execute(
        """
        UPDATE teams
        SET
            frozen = 1,
            status = 'frozen'
        WHERE team_id = ?
        """,
        (team_id,),
    )

    conn.commit()
    conn.close()

    return jsonify({
        "ok": True
    })


# ===========================================================================
# ADMIN — UNFREEZE TEAM
# ===========================================================================

@app.route(
    "/admin/team/<int:team_id>/unfreeze",
    methods=["POST"]
)
@require_admin
def admin_unfreeze(team_id):

    team = get_team_by_id(team_id)

    if not team:
        return jsonify({
            "ok": False,
            "reason": "team_not_found"
        }), 404

    # If they had already completed the event,
    # keep them completed.
    if team["current_level"] > TOTAL_LEVELS:

        restored_status = "completed"

    else:

        restored_status = "playing"

    conn = get_db()

    conn.execute(
        """
        UPDATE teams
        SET
            frozen = 0,
            status = ?
        WHERE team_id = ?
        """,
        (
            restored_status,
            team_id,
        ),
    )

    conn.commit()
    conn.close()

    return jsonify({
        "ok": True
    })


# ===========================================================================
# ADMIN — DELETE / REMOVE TEAM
# ===========================================================================

@app.route(
    "/admin/team/<int:team_id>/delete",
    methods=["POST"]
)
@require_admin
def admin_delete_team(team_id):

    team = get_team_by_id(team_id)

    if not team:
        return jsonify({
            "ok": False,
            "reason": "team_not_found"
        }), 404

    conn = get_db()

    conn.execute(
        "DELETE FROM teams WHERE team_id = ?",
        (team_id,),
    )

    conn.commit()
    conn.close()

    # If the deleted team is the current admin browser's
    # team session, there is no player session relationship
    # to worry about because this is a host-only operation.

    return jsonify({
        "ok": True
    })


# ===========================================================================
# LEADERBOARD
# ===========================================================================

@app.route("/leaderboard")
def leaderboard_page():

    return render_template(
        "leaderboard.html",
        total_levels=TOTAL_LEVELS
    )


@app.route("/api/leaderboard")
def api_leaderboard():

    conn = get_db()

    rows = conn.execute(
        "SELECT * FROM teams"
    ).fetchall()

    conn.close()

    state = get_event_state()

    finished = [
        team
        for team in rows
        if team["status"] == "completed"
    ]

    playing = [
        team
        for team in rows
        if team["status"] != "completed"
    ]

    # Completed teams are ranked by completion time.
    finished.sort(
        key=lambda team:
            team["completion_time"] or ""
    )

    # Active teams are ranked by current level.
    playing.sort(
        key=lambda team:
            team["current_level"],
        reverse=True
    )

    ranked = finished + playing

    data = []

    for index, team in enumerate(
        ranked,
        start=1
    ):

        data.append({
            "rank": index,
            "team_name": team["team_name"],
            "current_level": min(
                team["current_level"],
                TOTAL_LEVELS
            ),
            "status": team["status"],
            "completion_time": team["completion_time"],
        })

    return jsonify({

        "event_status":
            state["status"],

        "elapsed_seconds":
            event_elapsed_seconds(state),

        "teams":
            data,
    })


# ===========================================================================
# ERROR HANDLING
# ===========================================================================

@app.errorhandler(404)
def not_found(e):

    return render_template(
        "levels/not_found.html"
    ), 404


@app.errorhandler(500)
def server_error(e):

    return render_template(
        "error.html"
    ), 500


# ===========================================================================
# START APPLICATION
# ===========================================================================

if __name__ == "__main__":

    init_db()

    app.run(
        debug=True,
        host="0.0.0.0",
        port=5000
    )