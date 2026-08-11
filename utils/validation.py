"""
Answer storage + normalization.

CRITICAL RULE (Phase 4 - Backend Implementation Rules):
All official answers live ONLY here, in Python, server-side.
They are never sent to the browser in HTML or JavaScript.
"""

import re

LEVEL_ROUTES = {
    1: "pat_cummins",
    2: "9_jofra_suresh_0",
    3: "15",
    4: "kxip_mi",
    5: "wh1stle_tha7a",
    6: "msd7vk1r45",
}

STEP_ANSWERS = {
    (1, "output"): "110",
    (1, "binary"): "6",
    (3, "passcode"): "18_may_2016",
    (5, "q1"): "0",
    (5, "q2"): "11",
}

# List of normalized valid defunct IPL teams for Level 6 Step Verification
DEFUNCT_IPL_TEAMS = {
    "deccan_chargers",
    "pune_warriors_india",
    "gujarat_lions",
    "rising_pune_supergiant",
    "kochi_tuskers"
}

CHAMPIONS_ARCHIVE = {
    "2013": "mi",
    "2010": "csk",
    "2012": "kkr",
    "2019": "mi",
    "2022": "gt",
    "2021": "csk",
    "2015": "mi",
    "2014": "kkr",
    "2009": "dc",
    "2025": "rcb",
}

CHAMPIONS_ARCHIVE_DISPLAY_ORDER = [
    "2025", "2009", "2013", "2010", "2014",
    "2015", "2021", "2022", "2012", "2019",
]

TOTAL_LEVELS = 7


def normalize_answer(raw: str) -> str:
    if raw is None:
        return ""
    value = raw.strip().lower()
    value = value.replace(" ", "_").replace("-", "_")
    value = re.sub(r"[^a-z0-9_]", "", value)
    return re.sub(r"_+", "_", value).strip("_")


def check_level_answer(level: int, raw_answer: str) -> bool:
    expected = LEVEL_ROUTES.get(level)
    if expected is None:
        return False
    return normalize_answer(raw_answer) == expected


def check_step_answer(level: int, step_id: str, raw_answer: str) -> bool:
    if level == 6 and step_id == "defunct_team":
        return normalize_answer(raw_answer) in DEFUNCT_IPL_TEAMS

    expected = STEP_ANSWERS.get((level, step_id))
    if expected is None:
        return False
    return normalize_answer(raw_answer) == expected


def check_champions_archive(submitted: dict) -> bool:
    if not submitted:
        return False
    for year, expected in CHAMPIONS_ARCHIVE.items():
        given = normalize_answer(submitted.get(year, ""))
        if given != expected:
            return False
    return True
