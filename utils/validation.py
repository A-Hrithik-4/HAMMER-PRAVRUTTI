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
    4: "wh1stle_tha7a",
    5: "kxip_mi",
    6: "2014_2015_2008_2025",
}

STEP_ANSWERS = {
    (1, "output"): "110",
    (1, "binary"): "6",
    (3, "passcode"): "18_may_2016",
    (4, "q1"): "0",
    (4, "q2"): "11",
    (5, "stage1_override"): "cynergy_club",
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
