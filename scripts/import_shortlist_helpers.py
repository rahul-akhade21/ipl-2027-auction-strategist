"""Shared helper extracted from import_shortlist.py."""


def bowling_from(style, old=None):
    s = style.upper()
    if not s:
        return None
    arm = "Left-arm" if s.startswith("LEFT") else "Right-arm"
    if "SPIN" in s or "ORTHODOX" in s or "UNORTHODOX" in s:
        if "LEG" in s:
            st, var = "Wrist-spin", "Leg-break"
        elif "UNORTHODOX" in s:
            st, var = "Wrist-spin", "Left-arm wrist-spin"
        elif "ORTHODOX" in s:
            st, var = "Finger-spin", "Left-arm orthodox"
        else:
            st, var = "Finger-spin", "Off-break"
        return {"type": "Spin", "arm": arm, "phase": "Middle overs", "spinType": st, "variety": var}
    phase = (old or {}).get("phase") if (old or {}).get("type") == "Pace" else None
    return {"type": "Pace", "arm": arm, "phase": phase or "Middle overs", "spinType": None, "variety": None}
