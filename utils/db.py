"""
Database utility module.
Handles SQLite connection, schema creation and small helper queries.
All progression / answer logic stays OUT of this file on purpose —
this file only knows how to talk to the database.
"""

import os
import sqlite3
from datetime import datetime

DB_PATH = os.environ.get("DB_PATH", "database.db")


def get_db():
    """Return a new sqlite3 connection with row access by column name."""
    db_dir = os.path.dirname(DB_PATH)
    if db_dir:
        os.makedirs(db_dir, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    """Create the teams table if it does not already exist."""
    conn = get_db()
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS teams (
            team_id INTEGER PRIMARY KEY AUTOINCREMENT,
            team_name TEXT UNIQUE NOT NULL,
            current_level INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'registered',
            frozen INTEGER NOT NULL DEFAULT 0,
            start_time TEXT,
            completion_time TEXT,
            created_at TEXT NOT NULL
        )
        """
    )
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS event_state (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            status TEXT NOT NULL DEFAULT 'not_started',
            event_start_time TEXT,
            paused_at TEXT,
            total_paused_seconds REAL NOT NULL DEFAULT 0
        )
        """
    )
    # Ensure a single event_state row always exists.
    conn.execute(
        "INSERT OR IGNORE INTO event_state (id, status) VALUES (1, 'not_started')"
    )
    conn.commit()
    conn.close()


def now_iso():
    return datetime.utcnow().isoformat()


def set_team_level(team_id, level):
    """
    Force-set a team's current_level, bypassing normal forward progression.
    Used for penalties (e.g. Level 4 Q1 wrong-answer demotion back to Level 1)
    where a team needs to be pushed backward instead of forward.
    """
    conn = get_db()
    conn.execute(
        "UPDATE teams SET current_level = ? WHERE team_id = ?",
        (level, team_id),
    )
    conn.commit()
    conn.close()
