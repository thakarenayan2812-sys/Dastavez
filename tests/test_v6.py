"""Version 6: the officer's own decision, how the farmer hears of it, and the receipt that proves it."""

import io
import re
from pathlib import Path

import pytest
from pypdf import PdfReader

from engine import decision, pdf

from .conftest import client, ok

ALL = list(decision.CONDITIONS)


def give(o, cid, outcome="approved", **more):
    old = ok(o.get(f"/api/claims/{cid}")).json()["decision"]
    b = {
        "outcome": outcome,
        "accepted": ALL,
        "officer": "Test  Officer",
        "post": "talathi",
        "reason": "I walked the field and checked.",
        "lang": "en",
        "previous": (old or {}).get("id"),
    }
    return o.post(f"/api/claims/{cid}/decision", json=b | more)


def one(o, on_phone):
    for c in ok(o.get("/api/claims")).json()["claims"]:
        if c["on_phone"] == on_phone and c["parcel_id"]:
            return c["id"]
    pytest.fail("no such claim in the sample data")


def test_every_condition_must_be_accepted(officer):
    cid = one(officer, False)
    for some in ([], ALL[:-1], ALL + ["extra"]):
        assert give(officer, cid, accepted=some).json()["error"] == "accept_all"
    assert give(officer, cid, officer=" ").json()["error"] == "officer_name"
    assert give(officer, cid, post="king").status_code == 422
    assert give(officer, cid, outcome="maybe").status_code == 422
    assert give(officer, cid, outcome="rejected", reason=" ").json()["error"] == "reason_needed"
    assert ok(officer.get(f"/api/claims/{cid}")).json()["decision"] is None


def test_the_farmer_hears_it_on_the_phone(officer, savita):
    cid = ok(savita.get("/api/farmer/claims")).json()[0]["id"]
    r = ok(give(officer, cid)).json()
    assert r["sent"] == "phone"
    mine = next(c for c in ok(savita.get("/api/farmer/claims")).json() if c["id"] == cid)["decision"]
    assert mine["outcome"] == "approved" and mine["officer"] == "Test Officer"
    assert "Test Officer" in mine["told"]["en"] and cid in mine["told"]["mr"] and cid in mine["told"]["hi"]
    assert ok(savita.get(f"/api/decisions/{r['id']}.pdf")).content[:4] == b"%PDF"
    ok(savita.post(f"/api/farmer/decisions/{r['id']}/seen"))
    d = ok(officer.get(f"/api/claims/{cid}")).json()
    assert d["decision"]["seen_at"] and [e["type"] for e in d["events"]][-2:] == ["decision_approved", "decision_seen"]


def test_an_office_claim_gets_a_receipt_that_can_be_checked(officer, savita):
    cid = one(officer, False)
    r = ok(give(officer, cid)).json()
    assert r["sent"] == "paper"
    data = ok(officer.get(f"/api/decisions/{r['id']}.pdf")).content
    text = " ".join(p.extract_text() for p in PdfReader(io.BytesIO(data)).pages)
    for word in ("Approved", "Test Officer", "Talathi", cid, r["id"], "I am responsible", "Signature of the officer"):
        assert word in text, word
    # anyone with the paper can check it, and sees the officer but not the farmer
    link = next(
        a.get_object()["/A"]["/URI"]
        for p in PdfReader(io.BytesIO(data)).pages
        for a in p.get("/Annots", [])
        if "/A" in a.get_object()
    )
    path, h = re.search(r"/verify/(R-\w+)\?h=(\w+)", link).groups()
    seen = ok(client().get(f"/api/verify/{path}?h={h}")).json()
    assert (seen["result"], seen["outcome"], seen["officer"], seen["claim"]) == (
        "match",
        "approved",
        "Test Officer",
        cid,
    )
    name = ok(officer.get(f"/api/claims/{cid}")).json()["name"]["en"]
    assert name not in str(seen)
    assert "outcome" not in ok(client().get(f"/api/verify/{path}")).json()  # the number alone tells nothing
    assert ok(client().get(f"/api/verify/{path}?h={'0' * 16}")).json()["result"] == "changed"
    up = lambda x: ok(client().post("/api/verify/upload", files={"file": ("a.pdf", x, "application/pdf")})).json()
    assert up(data)["outcome"] == "approved"
    assert up(data + b" ")["result"] == "changed"
    # another farmer cannot open it
    assert savita.get(f"/api/decisions/{r['id']}.pdf").status_code in (403, 404)
    assert client().get(f"/api/decisions/{r['id']}.pdf").status_code == 401


def test_a_decision_can_be_changed_and_nothing_is_hidden(officer):
    cid = one(officer, False)
    a = ok(give(officer, cid)).json()
    stale = give(officer, cid, previous=None)
    assert (stale.status_code, stale.json()["error"]) == (409, "decision_changed")
    assert give(officer, cid, outcome="rejected", reason="").json()["error"] == "reason_needed"
    b = ok(give(officer, cid, outcome="rejected", reason="A second visit showed another field.")).json()
    d = ok(officer.get(f"/api/claims/{cid}")).json()
    assert d["decision"]["id"] == b["id"] and d["decision"]["outcome"] == "rejected"
    kinds = [e["type"] for e in d["events"]]
    assert "decision_approved" in kinds and kinds[-1] == "decision_rejected"
    ok(officer.get(f"/api/decisions/{a['id']}.pdf"))
    assert ok(client().get(f"/api/verify/{a['id']}")).json()["newest"] is False


def test_only_this_office_decides(officer, savita, logins):
    cid = one(officer, False)
    body = {"outcome": "approved", "accepted": ALL, "officer": "Someone", "post": "talathi"}
    assert savita.post(f"/api/claims/{cid}/decision", json=body).status_code in (401, 403)
    assert client().post(f"/api/claims/{cid}/decision", json=body).status_code == 401
    other = client()
    v = next(x for x in logins["villages"] if x["login"])
    ok(other.post("/api/login", json={"login": v["login"], "secret": v["password"]}))
    if not any(c["id"] == cid for c in ok(other.get("/api/claims")).json()["claims"]):
        assert other.post(f"/api/claims/{cid}/decision", json=body).status_code == 404


def test_erasing_a_claim_erases_its_decisions(officer):
    from api.db import Claim, Decision
    from api.routes.village import erase_claim
    from api.service import write

    cid = one(officer, False)
    r = ok(give(officer, cid)).json()
    with write() as s:
        erase_claim(s, s.get(Claim, cid), "test")
        x = s.get(Decision, r["id"])
        assert x.content_enc == "" and x.pdf_file is None
    v = ok(client().get(f"/api/verify/{r['id']}")).json()
    assert v["result"] == "erased" and "officer" not in v


def test_the_app_still_never_decides():
    """Only the officer's route may write a decision."""
    for f in [*Path("engine").glob("*.py"), *Path("api").rglob("*.py")]:
        if f.name != "decisions.py":
            assert "Decision(" not in f.read_text(encoding="utf-8").replace("class Decision(Base)", ""), f


def test_the_pdf_logo_is_the_logo_of_the_app():
    ui = Path("web/src/ui.jsx").read_text(encoding="utf-8")
    for dark in (True, False):
        colours = [c for c, _ in pdf.logo_shapes(dark)]
        assert len(colours) == 8  # the sheet, four rings, the bank, the river, the folded corner
        assert all(c in ui for c in colours)
    icon = Path("web/public/icon.svg").read_text(encoding="utf-8")
    assert all(c in icon for c, _ in pdf.logo_shapes(False))
    # no colour of the old look is left in the papers
    src = Path("engine/pdf.py").read_text(encoding="utf-8").upper()
    assert not any(c in src for c in ("#17392B", "#3E7C38", "#4C8B45", "(23, 57, 43)"))
