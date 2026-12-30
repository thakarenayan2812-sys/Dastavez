"""Evidence rules. They describe how well sources agree. They never approve or reject a claim.
The cut-offs are starting points chosen by the team, not official limits."""

ORDER = ("conflict", "missing", "partial", "verified")
POINTS = {"verified": 1, "partial": 0.5, "conflict": 0, "missing": 0}


def satellite_flood(pixels, wet_share):
    if pixels < 25:
        return "unsure"  # field too small to judge
    if wet_share >= 0.50:
        return "supports"
    if wet_share <= 0.10:
        return "against"
    return "unsure"


def satellite_crop(pixels, clear_share, before, after):
    if before is None or after is None:
        return "unsure"
    if pixels < 25 or clear_share < 0.80 or before < 0.40:
        return "unsure"
    fall = before - after
    if fall >= 0.25:
        return "supports"
    if fall < 0.10:
        return "against"
    return "unsure"


def flood_or_damage(satellite, yes, no):  # questions 1 and 2
    if no > 0 or satellite == "against":
        return "conflict"
    if satellite == "supports" and yes >= 2:
        return "verified"
    if satellite == "supports" or yes >= 1:
        return "partial"
    return "missing"


def right_field(metres):  # question 3; None = no location for the photo
    if metres is None:
        return "missing"
    return "verified" if metres <= 30 else "partial" if metres <= 200 else "conflict"


def who_grew(names_claimant, names_other, has_paper):  # question 4
    if names_other > 0:
        return "conflict"
    if names_claimant >= 2 and has_paper:
        return "verified"
    if names_claimant >= 1 or has_paper:
        return "partial"
    return "missing"


def overall(q):
    for s in ("conflict", "missing", "partial"):
        if s in q:
            return s
    return "verified"


def strength(q):  # review order only, never approval
    return int(sum(POINTS[s] for s in q) / 4 * 100 + 0.5)


def evaluate(c):
    q = [
        flood_or_damage(satellite_flood(c["pixels"], c["wet"]), c["flood_yes"], c["flood_no"]),
        flood_or_damage(
            satellite_crop(c["pixels"], c["clear"], c["before"], c["after"]), c["damage_yes"], c["damage_no"]
        ),
        right_field(c["photo_metres"]),
        who_grew(c["names_claimant"], c["names_other"], c["paper"]),
    ]
    return {"questions": q, "overall": overall(q), "strength": strength(q)}


def next_steps(c):
    """Best next action first. Codes are turned into words in texts.py."""
    now, steps = evaluate(c), []

    def attempt(code, n=0, **change):
        after = evaluate({**c, **change})
        if after["strength"] > now["strength"]:
            steps.append({"code": code, "n": n, "gain": after["strength"] - now["strength"], "then": after["overall"]})

    if not c["paper"]:
        attempt("paper", paper=True)
    left = 3 - c["answered"]
    if left > 0:
        attempt(
            "witness",
            left,
            flood_yes=c["flood_yes"] + left,
            damage_yes=c["damage_yes"] + left,
            names_claimant=c["names_claimant"] + left,
        )
    if c["photo_metres"] is None:
        attempt("photo", photo_metres=0)
    if "conflict" in now["questions"]:
        steps.append({"code": "visit_conflict", "n": 0, "gain": 0, "then": now["overall"]})
    elif not steps and now["overall"] != "verified":
        steps.append(
            {"code": "visit_small" if c["pixels"] < 25 else "visit_unsure", "n": 0, "gain": 0, "then": now["overall"]}
        )
    return sorted(steps, key=lambda s: -s["gain"])
