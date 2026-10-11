"""
Answer storage + normalization for HAMMER 2026.

CRITICAL SECURITY RULE:
All official answers live ONLY here, in Python, server-side.
They are never sent to the browser in plain form.
"""

import re

TOTAL_LEVELS = 6

LEVEL_ROUTES = {
    1: "29",               # Level 1: Rinku Singh runs needed
    2: "yusuf_pathan",     # Level 2: First player dismissed obstructing the field
    3: "champion",         # Level 3: Selection Caesar Cipher (-8 from KPIUXQWV)
    4: "trophy",           # Level 4: Braille Distortion Protocol
}

STEP_ANSWERS = {
    (3, "q14"): "0",       # Level 3 RCB 49 double-digit batsmen question
}

# Level 5 target sequence: 29 -> 20 -> 28 -> 25
LEVEL5_TARGET_SEQUENCE = [29, 20, 28, 25]

# Final Boss 4 questions
BOSS_ANSWERS = {
    "q1": "chris_gayle",        # Century & 3-wicket haul in same 2011 match
    "q2": "tushar_deshpande",   # First Impact Player to step onto the field
    "q3": "krunal_pandya",      # Player of the Match in finals for 2 different teams
    "q4": "29",                 # Runs KKR needed in Rinku Singh final over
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
    # Support alternate forms like 29 or 29_runs for level 1
    if level == 1:
        return norm in ("29", "29_runs")
    return norm == expected


def check_step_answer(level: int, step_id: str, raw_answer: str) -> bool:
    """Verify multi-step verification answers."""
    expected = STEP_ANSWERS.get((level, step_id))
    if expected is None:
        return False
    norm = normalize_answer(raw_answer)
    if step_id == "q14":
        return norm in ("0", "zero", "none")
    return norm == expected


def check_level5_sequence(selected_sequence: list) -> bool:
    """Validate Level 5 sequence selection: 29 -> 20 -> 28 -> 25."""
    if not isinstance(selected_sequence, list) or len(selected_sequence) != len(LEVEL5_TARGET_SEQUENCE):
        return False
    try:
        nums = [int(x) for x in selected_sequence]
        return nums == LEVEL5_TARGET_SEQUENCE
    except (ValueError, TypeError):
        return False


def check_boss_all_answers(submitted: dict) -> bool:
    """Verify Final Boss answers. All 4 must be correct."""
    if not isinstance(submitted, dict):
        return False
    for key, expected in BOSS_ANSWERS.items():
        user_val = normalize_answer(submitted.get(key, ""))
        if key == "q4":
            if user_val not in ("29", "29_runs"):
                return False
        else:
            if user_val != expected:
                return False
    return True
