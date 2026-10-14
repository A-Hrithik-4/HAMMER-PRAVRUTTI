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
    "q1": "anil kumble",    # Player of the Match in Final despite losing
    "q2": "20",             # Deepak Chahar dots in 4-over spell
    "q3": "slap gate",       # Harbhajan Singh & Sreesanth altercation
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
    """Verify route-based answer for a given level.
    Only specific exact answers are correct: lowercase, underscore, zero allowances."""
    expected = LEVEL_ROUTES.get(level)
    if expected is None or not raw_answer:
        return False
    clean = str(raw_answer).strip().strip("/").lower()
    return clean in (expected, expected.replace("_", " "))


def check_step_answer(level: int, step_id: str, raw_answer: str) -> bool:
    """Verify multi-step verification answers.
    Strictly exact lowercase matches with zero allowances."""
    if not raw_answer:
        return False
    clean = str(raw_answer).strip().strip("/").lower()
    if level == 3:
        return clean == "9"
    if level == 4:
        if step_id in ("riddle", "q1"):
            return clean == "braille"
        if step_id in ("final", "passkey"):
            return clean in ("winning_bid", "winning bid")
    return False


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
    """Verify Final Boss answers. All 3 must be strictly correct."""
    if not isinstance(submitted, dict):
        return False

    q1 = str(submitted.get("q1", "")).strip().lower()
    q2 = str(submitted.get("q2", "")).strip()
    q3 = str(submitted.get("q3", "")).strip().lower()

    q1_ok = q1 in ("anil kumble", "anil_kumble")
    q2_ok = q2 == "20"
    q3_ok = q3 in ("slap gate", "slap_gate")

    return q1_ok and q2_ok and q3_ok
