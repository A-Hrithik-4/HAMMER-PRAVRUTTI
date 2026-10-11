"""
Answer storage + normalization.

CRITICAL SECURITY RULE:
All official answers live ONLY here, in Python, server-side.
They are never sent to the browser in HTML or JavaScript.
"""

import re

TOTAL_LEVELS = 6

LEVEL_ROUTES = {
    1: "placeholder_l1",
    2: "placeholder_l2",
    3: "placeholder_l3",
    4: "kxip_mi",  # Retained from Version 1 (Level 4: The Website Lies)
    5: "placeholder_l5",
    6: "placeholder_boss",  # Final Boss override key
}

STEP_ANSWERS = {
    # Placeholders for multi-step / interactive verification
    # (e.g. (1, "step_id"): "expected_answer")
}


def normalize_answer(raw: str) -> str:
    """Normalize input strings for consistent server-side comparison."""
    if raw is None:
        return ""
    value = raw.strip().lower()
    value = value.replace(" ", "_").replace("-", "_")
    value = re.sub(r"[^a-z0-9_]", "", value)
    return re.sub(r"_+", "_", value).strip("_")


def check_level_answer(level: int, raw_answer: str) -> bool:
    """Verify route-based answer for a given level."""
    expected = LEVEL_ROUTES.get(level)
    if expected is None:
        return False
    return normalize_answer(raw_answer) == expected


def check_step_answer(level: int, step_id: str, raw_answer: str) -> bool:
    """Verify multi-step verification answers."""
    expected = STEP_ANSWERS.get((level, step_id))
    if expected is None:
        return False
    return normalize_answer(raw_answer) == expected


def check_boss_answer(raw_answer: str) -> bool:
    """Verify Final Boss submission."""
    expected = LEVEL_ROUTES.get(6, "placeholder_boss")
    return normalize_answer(raw_answer) == expected
