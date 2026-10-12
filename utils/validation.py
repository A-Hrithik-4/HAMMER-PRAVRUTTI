"""
Answer storage + normalization for HAMMER 2026.

CRITICAL SECURITY RULE:
All official answers live ONLY here, in Python, server-side.
They are never sent to the browser in plain form.
"""

import re

TOTAL_LEVELS = 6

LEVEL_ROUTES = {
    1: "kolkata_knight_riders",  # Level 1: Kallis & Morgan overseas duo -> kolkata_knight_riders
    2: "chris_gayle",      # Level 2: Century and 3 wickets in same IPL match
    3: "champ1ons",        # Level 3: Selection Caesar Cipher (champ1ons)
    4: "winning_bid",      # Level 4: Braille Distortion -> WINNING BID
}

STEP_ANSWERS = {
    (3, "q14"): "0",       # Level 3 RCB 49 double-digit batsmen question
}

# Level 5 target sequence: 25 -> 19 -> 0 -> 15
LEVEL5_TARGET_SEQUENCE = [25, 19, 0, 15]

# Final Boss 3 questions
BOSS_ANSWERS = {
    "q1": "anil_kumble",    # Player of the Match in Final despite losing
    "q2": "20",             # Deepak Chahar dots in 4-over spell
    "q3": "slap_gate",       # Harbhajan Singh & Sreesanth altercation
}


def normalize_answer(raw: str) -> str:
    """Normalize input strings for consistent server-side comparison."""
    if raw is None:
        return ""
    value = str(raw).strip().lower()
    value = value.replace(" ", "_").replace("-", "_")
    value = re.sub(r"[^a-z0-9_]", "", value)
    return re.sub(r"_+", "_", value).strip("_")


def check_level_answer(level: int, raw_answer: str) -> bool:
    """Verify route-based answer for a given level."""
    expected = LEVEL_ROUTES.get(level)
    if expected is None:
        return False
    norm = normalize_answer(raw_answer)
    if level == 1:
        return norm in ("kolkata_knight_riders", "kolkata_knight_rider", "kolkataknightriders")
    if level == 2:
        return norm in ("chris_gayle", "gayle", "chrisgayle", "christopher_henry_gayle")
    if level == 3:
        if not raw_answer:
            return False
        clean = raw_answer.strip()
        return clean in ("champ1ions", "champ1ons") and clean.islower()
    if level == 4:
        return norm in ("winning_bid", "winningbid")
    return norm == expected


def check_step_answer(level: int, step_id: str, raw_answer: str) -> bool:
    """Verify multi-step verification answers."""
    norm = normalize_answer(raw_answer)
    if level == 3:
        return norm in ("champ1ons", "champions", "champion", "9", "09", "9_runs", "nine")
    if level == 4:
        if step_id in ("riddle", "q1"):
            return norm == "braille"
        if step_id in ("final", "passkey"):
            return norm in ("winning_bid", "winningbid")
    expected = STEP_ANSWERS.get((level, step_id))
    if expected is None:
        return False
    if step_id == "q14":
        return norm in ("0", "zero", "none")
    return norm == expected


def check_level5_sequence(selected_sequence: list) -> bool:
    """Validate Level 5 sequence selection: 25 -> 19 -> 0 -> 15."""
    if not isinstance(selected_sequence, list) or len(selected_sequence) != len(LEVEL5_TARGET_SEQUENCE):
        return False
    try:
        nums = [int(x) for x in selected_sequence]
        return nums == LEVEL5_TARGET_SEQUENCE
    except (ValueError, TypeError):
        return False


def check_boss_all_answers(submitted: dict) -> bool:
    """Verify Final Boss answers. All 3 must be correct."""
    if not isinstance(submitted, dict):
        return False
    
    q1 = normalize_answer(submitted.get("q1", ""))
    q2 = normalize_answer(submitted.get("q2", ""))
    q3 = normalize_answer(submitted.get("q3", ""))

    q1_ok = q1 in ("anil_kumble", "anilkumble", "kumble")
    q2_ok = q2 in ("20", "twenty", "20_dots", "20_dot_balls")
    q3_ok = q3 in ("slap_gate", "slapgate", "slap_gate_controversy")

    return q1_ok and q2_ok and q3_ok
