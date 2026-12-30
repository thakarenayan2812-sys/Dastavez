"""The public website: it says only what the engine and the README say, and it stays apart from the app."""

import json
import re
import shutil
import subprocess
from itertools import product
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from engine import rules
from tools.make_site_sample import sample

SITE = Path("web/src/site")
read = lambda p: Path(p).read_text(encoding="utf-8")


def test_home_shows_what_the_engine_says():
    fresh = json.loads(json.dumps(sample()[0], ensure_ascii=False))
    assert json.loads(read(SITE / "sample.json")) == fresh, "run: python tools/make_site_sample.py"
    assert fresh["questions"] == ["verified", "verified", "verified", "partial"] and fresh["overall"] == "partial"


def test_flood_shares_are_the_measured_ones():
    shown = dict(re.findall(r"\['(2025-\d\d-\d\d)', (\d+)\]", read(SITE / "Flood.jsx")))
    assert list(shown) == ["2025-09-06", "2025-09-18", "2025-09-30", "2025-10-12"] and shown["2025-09-06"] == "0"
    said = re.search(r"18 Sep / 30 Sep / 12 Oct 2025 \| (\d+)% / (\d+)% / (\d+)%", read("README.md")).groups()
    assert tuple(shown.values())[1:] == said
    for day, share in list(shown.items())[1:]:  # the picture of the water agrees with the number beside it
        a = np.array(Image.open(f"web/public/sat/village_water_{day}.png"))[..., 3]
        assert abs((a > 60).mean() * 100 - int(share)) <= 1.5, day


def test_home_is_apart_from_the_app():
    app, sw = read("web/src/App.jsx"), read("web/make_sw.mjs")
    for name in (
        "SiteHome",
        "SiteGuide",
        "SiteEvidence",
        "SiteHow",
        "SiteOffices",
        "SiteAbout",
        "SiteBusiness",
    ):  # loaded only when they are opened
        assert f"import('./site/{name}.jsx')" in app
    assert "from './site/" not in app
    skip = re.search(r"!/(.+?)/\.test\(f\)", sw)[1]
    for name in [
        *("Site-x.js", "SitePage-x.css", "SiteGuide-x.js", "SiteEvidence-x.js", "SiteHome-x.js", "SiteHome-x.css"),
        *(
            "SiteHow-x.js",
            "SiteOffices-x.js",
            "SiteAbout-x.js",
            "SiteBusiness-x.js",
            "SiteBusiness-x.css",
            "siteMore-x.css",
            "siteCloud-x.js",
        ),
        *(p.name for d in ("pictures", "shots") for p in (SITE / d).iterdir()),
    ]:
        assert re.search(skip, name), name  # never in the offline list of the phones
    names = lambda p: set(re.findall(r"\.([a-zA-Z][\w-]*)", re.sub(r"/\*.*?\*/", "", read(p), flags=re.S)))
    old = set().union(*(names(p) for p in Path("web/src").glob("*.css")))
    assert names(SITE / "site.css") & old <= {"active", "btn", "fig", "langs", "on", "stamp", "status", "themer"}
    assert names(SITE / "pages.css") & old <= {"btn", "hear", "on", "skip", "stamp"}
    assert names(SITE / "scenes.css") & old <= {"btn", "fig", "on"}
    assert names(SITE / "siteMore.css") & old <= {"btn", "on"}
    assert names(SITE / "siteBusiness.css") & old <= {"btn"}
    old |= names(Path("web/src/figures/figures.css"))
    for f in ("siteHero.css", "siteRide.css", "siteLand.css"):
        assert names(SITE / f) & old <= {"away", "btn", "fig", "lines", "on", "org", "w3"}, f  # w3.org: a drawn mask


def test_logins_do_not_end_on_the_public_page():
    for f in ("open/Login.jsx", "open/Invite.jsx"):
        assert "nav('/')" not in read(f"web/src/{f}") and ": '/'," not in read(f"web/src/{f}"), f


BUSINESS = (  # the only sentences that may name the government or say what the app never does
    "What the government gets",
    "The app never approves, rejects or proves ownership.",
    "government budgets prefer a fixed amount.",
    "It is meant to work alongside government systems, not to replace them.",
    "Government buying is slow and may need tenders",
)
SOURCES = (
    "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2024/jul/doc2024725353401.pdf",
    "https://factodata.com/total-district-in-india-state-wise-full-list/",
    "https://www.deccanherald.com/india/maharashtra/maharashtra-announces-rs-31628-crore-relief-package-for-flood-hit-farmers-3755715",
    "https://egov.eletsonline.com/2025/03/maharashtra-cutting-through-red-tapism-and-corruption-with-e-panchnama-initiative/",
    "https://www.devdiscourse.com/article/headlines/3361153-maharashtra-farmers-to-benefit-from-satellite-imagery-for-crop-damage-assessment",
)


def test_public_words():
    text = "\n".join(read(p) for p in SITE.rglob("*.js*")).lower().replace("http://www.w3.org", "")
    for said in (*BUSINESS, *SOURCES):
        assert text.count(said.lower()) == 1, said
        text = text.replace(said.lower(), "")
    assert text.count("https://incursion.tech") == 1  # the event, on the About page
    text = text.replace("https://incursion.tech", "")
    text = text.replace(
        "a government team", ""
    )  # the photo of a panchnama team. Nothing says a government uses the app
    for w in (
        *("fraud", "fake farmer", "fake claim", "suspicious", "compliant", "guarantee", "try demo", "government"),
        *("approves", "rejects", "सरकारमान्य", "http://", "https://"),
    ):
        assert w not in text, w


PEOPLE = ("none", "yes", "unsure", "no", "other")


@pytest.mark.skipif(not shutil.which("node"), reason="needs Node")
def test_try_it_says_what_the_engine_says():
    """Every choice the panel offers, run through rules.js and through engine/rules.py."""
    code = """
    import { CHOICES, evaluate, facts } from './web/src/site/rules.js';
    const out = [], P = CHOICES.person;
    for (const radar in CHOICES.radar) for (const crop in CHOICES.crop) for (const photo in CHOICES.photo)
      for (const a of P) for (const b of P) for (const c of P) for (const paper of [false, true]) for (const tiny of [false, true]) {
        const f = facts({ radar, crop, photo, people: [a, b, c], paper, tiny }), r = evaluate(f);
        out.push([f, r.questions, r.overall, r.strength]);
      }
    console.log(JSON.stringify([P, out]));"""
    run = subprocess.run(
        ["node", "--input-type=module", "-e", code], capture_output=True, text=True, encoding="utf-8", timeout=60
    )
    assert run.returncode == 0, run.stderr
    people, out = json.loads(run.stdout)
    assert tuple(people) == PEOPLE and len(out) == 4 * 4 * 4 * 5**3 * 2 * 2
    for f, q, overall, strength in out:
        assert rules.evaluate(f) == {"questions": q, "overall": overall, "strength": strength}, f
    assert {o[2] for o in out} == set(rules.ORDER)


@pytest.mark.skipif(not shutil.which("node"), reason="needs Node")
def test_rules_agree_at_their_edges():
    """The single rules, also with values the panel does not offer."""
    calls = [
        *(["satelliteFlood", *x] for x in product((0, 24, 25, 60), (0, 0.1, 0.11, 0.49, 0.5, 1))),
        *(
            ["satelliteCrop", *x]
            for x in product((24, 25), (0.79, 0.8, 1), (None, 0.39, 0.4, 0.7), (None, 0.1, 0.3, 0.44, 0.45, 0.6, 0.61))
        ),
        *(["floodOrDamage", *x] for x in product(("supports", "against", "unsure"), range(4), range(4))),
        *(["rightField", x] for x in (None, 0, 30, 30.1, 200, 200.1)),
        *(["whoGrew", *x] for x in product(range(4), range(3), (False, True))),
    ]
    code = f"import * as R from './web/src/site/rules.js'; console.log(JSON.stringify({json.dumps(calls)}.map(([f, ...a]) => R[f](...a))))"
    run = subprocess.run(
        ["node", "--input-type=module", "-e", code], capture_output=True, text=True, encoding="utf-8", timeout=60
    )
    assert run.returncode == 0, run.stderr
    python = {
        "satelliteFlood": rules.satellite_flood,
        "satelliteCrop": rules.satellite_crop,
        "floodOrDamage": rules.flood_or_damage,
        "rightField": rules.right_field,
        "whoGrew": rules.who_grew,
    }
    for (f, *a), got in zip(calls, json.loads(run.stdout), strict=True):
        assert python[f](*a) == got, (f, a)


def test_evidence_shows_the_numbers_and_limits_of_the_readme():
    page, readme = read(SITE / "evidenceText.js"), read("README.md")
    places = re.findall(r"x\('([^']+)', '[^']+', '[^']+'\), \[([\d, ]+)\], \[([\d, ]+)\]", page)
    assert len(places) == 2
    for place, wet, dry in places:
        (a, b, c), (d, e, f) = (list(map(int, x.split(","))) for x in (wet, dry))
        assert f"{a}% ({b} of {c:,}) against {d}% ({e} of {f:,})" in readme, place
        assert round(b / c * 100) == a and round(e / f * 100) == d
    shares = re.findall(r"'\), (\d+)\],", page[page.index("export const SHARES") : page.index("export const REAL")])
    assert f"| {shares[0]}% / {shares[1]}% / {shares[2]}% |" in readme
    plain = lambda x: re.sub(r"[*\\\"]", "", x).strip()
    said = {
        plain(x) for x in readme[readme.index("## Limits") : readme.index("## Safety and privacy")].split("\n- ")[1:]
    }
    part = plain(page[page.index("export const LIMITS") : page.index("export const SEAL")])
    assert len(said) > 20 and not [x for x in said if x not in part]
    limit = read("engine/satellite.py")
    assert "-14" in limit and page.count("−14 dB") == 6


def test_guide_has_a_real_screen_for_every_step_in_every_language():
    text, sizes = read(SITE / "guideText.js"), json.loads(read(SITE / "shots.json"))
    pics = re.findall(r"pic: '(\w+)'", text)
    assert [sum(p[0] == k for p in pics) for k in "ofw"] == [10, 8, 5]
    assert set(sizes) == {f"{p}-{g}" for p in pics for g in ("en", "mr", "hi")}
    for name, size in sizes.items():
        with Image.open(SITE / "shots" / f"site-{name}.webp") as im:
            assert list(im.size) == size, name
    for f in (
        "guideText.js",
        "evidenceText.js",
        "siteText.js",
        "businessText.js",
    ):  # every text has its three languages, and they differ
        src = re.sub(r"const x = .*", "", read(SITE / f))
        S = r"""('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")"""
        all3 = re.findall(rf"\bx\(\s*{S},\s*{S},\s*{S},?\s*\)", src)
        assert len(all3) == len(re.findall(r"\bx\(", src)) > 45
        for en, mr, hi in all3:
            assert en == mr == hi == "'NASA FIRMS'" or all(re.search(r"[\u0900-\u097F]", v) for v in (mr, hi)), en


def test_only_public_pages_have_a_share_picture():
    from api.main import DIST, app

    if not (DIST / "index.html").exists():
        pytest.skip("the screens are not built")
    c, titles = TestClient(app), set()
    for path in ("/", "/guide", "/evidence", "/how", "/offices", "/business", "/about"):
        r = c.get(path)
        titles.add(re.search(r"<title>(.*?)</title>", r.text)[1])
        pic = re.search(r'og:image" content="[^"]+(/share/\w+\.jpg)"', r.text)[1]
        assert r.headers["cache-control"] == "no-cache" and "content-security-policy" in r.headers
        with Image.open(Path("web/public" + pic)) as im:
            assert im.size == (1200, 630)
        assert c.get(pic).status_code == 200
        assert r.text.count('name="description"') == 1 and "helps a flood claim officer" not in r.text
    assert len(titles) == 7
    for path in ("/w/abc", "/f/F-0001", "/farmer", "/login", "/verify", "/officer"):
        t = c.get(path).text
        assert "<title>Dastavez</title>" in t and "og:" not in t, path


def test_app_links_to_the_guide():
    assert "/guide#officer" in read("web/src/officer/Shell.jsx") and "/guide#farmer" in read(
        "web/src/village/Farmer.jsx"
    )


def _node(code):
    run = subprocess.run(
        ["node", "--input-type=module", "-e", code], capture_output=True, text=True, encoding="utf-8", timeout=60
    )
    assert run.returncode == 0, run.stderr
    return json.loads(run.stdout)


@pytest.mark.skipif(not shutil.which("node"), reason="needs Node")
def test_seal_scene_uses_the_fingerprint_of_the_app():
    from hashlib import sha256

    from engine import seal

    kept = json.loads(read(SITE / "sample.json"))["seal"]
    texts = ["", "abc", "सविता", *("x" * n for n in (54, 55, 56, 63, 64, 65, 119, 120, 1000))]
    files = [kept["content"], *({**kept["content"], "area_ha": a} for a in (0.65, 0.74, 0.6, 9.64))]
    code = f"""import {{ sha256, fingerprint }} from './web/src/site/sha.js';
    console.log(JSON.stringify([{json.dumps(texts)}.map(sha256), {json.dumps(files)}.map(fingerprint)]))"""
    got = _node(code)
    assert got[0] == [sha256(x.encode()).hexdigest() for x in texts]
    assert got[1] == [seal.content_hash(x) for x in files]
    assert got[1][0] == kept["hash"] and len(set(got[1])) == len(files)


def test_home_has_its_ten_scenes_in_order():
    home = read(SITE / "SiteHome.jsx")
    order = "Opening Flood OneFile Ride Questions Lens TenMinutes BreakSeal FormSpeaks Ending".split()
    assert re.findall(r"<(\w+)(?: next=\{next\})? />", home) == order


def test_home_and_the_tabs_are_on_every_screen():
    tabs, app = read("web/src/Tabs.jsx"), read("web/src/App.jsx")
    pages = re.findall(r"\['(/\w+)', t\(", tabs)
    assert pages == ["/how", "/guide", "/evidence", "/offices", "/business", "/about", "/verify"]
    assert all(f'path="{p}' in app for p in pages) and '<NavLink to="/" end' in tabs
    for f in (
        "site/Site",
        "open/Login",
        "open/Verify",
        "open/Privacy",
        "open/Invite",
        "officer/Admin",
        "village/parts",
    ):
        assert "<TopBar" in read(f"web/src/{f}.jsx"), f
    assert read("web/src/officer/Shell.jsx").count("<Tabs") == 2  # on the bar, and in the menu of a small window
    for f in ("Farmer", "MyData"):
        phones = re.findall(r"<Phone(?=\s)[^>]*", read(f"web/src/village/{f}.jsx"))
        assert phones and all("tabs" in x for x in phones), f
    assert "tabs" not in read("web/src/village/Witness.jsx")  # ten minutes, one task
    assert "keep={step > 0}" in read("web/src/village/parts.jsx")  # a half-filled claim is never left by a tab


def test_sound_only_after_a_press():
    speak = read(SITE / "FormSpeaks.jsx")
    assert speak.count("say(") == 1 and "onClick={() => read(k)}" in speak and "autoPlay" not in speak
    for f in SITE.glob("*.jsx"):
        assert "say(" not in read(f) or f.name == "FormSpeaks.jsx", f.name


def test_later_pages_say_what_the_code_does():
    from api import security as sec
    from api import service as sv

    text, readme = read(SITE / "siteText.js"), read("README.md")
    for n in ("232,571", "48,108"):
        assert text.count(n) == 3 and n in readme
    assert f"After {sec.LOCK_TRIES} wrong tries a login is closed for {sec.LOCK_MIN} minutes." in text
    assert f"a link that lasts {sv.LINK_MINUTES} minutes" in text and "every 6 hours" in text
    assert "looks for satellite pictures every 6 hours" in readme
    pages = text + "".join(read(SITE / f"Site{n}.jsx") for n in ("How", "Offices", "About"))
    assert not re.search(r"₹|\brupees?\b|\bRs\b|\blakh\b|\bcrore\b", pages), "the project holds no price"
    tools = readme[readme.index("## Tools and licences") :]
    for name in re.findall(r"'([^']+)'\],", text[text.index("export const TOOLS") :]):
        for tool in re.sub(r"\(.*?\)", "", name).split(","):
            assert tool.strip() in tools, tool


@pytest.mark.skipif(not shutil.which("node"), reason="needs Node")
def test_business_numbers_are_the_ones_of_the_brief():
    """The figures we worked out for the page, and the calculator at our own price."""
    got = _node("""import * as M from './web/src/site/market.js';
    const v = (n) => Object.keys(M.DISTRICTS).map((k) => M.rupees(M.DISTRICTS[k] * n));
    console.log(JSON.stringify({ d: M.DISTRICTS, licence: v(M.LICENCE), setup: v(M.SETUP), low: v(M.RANGE[0]), high: v(M.RANGE[1]),
      range: M.RANGE, states: M.STATES, plan: M.plan().map((y) => [y.n, ...[y.setup, y.licence, y.total].map((x) => M.rupees(x))]),
      words: ['en', 'mr', 'hi'].map((g) => [M.rupees(96, g), M.rupees(6272, g)]), one: M.rupees(100) }))""")
    assert got["d"] == {"tam": 784, "sam": 323, "som": 12}
    assert got["licence"] == ["₹62.72 crore", "₹25.84 crore", "₹96 lakh"]
    assert got["setup"] == ["₹15.68 crore", "₹6.46 crore", "₹24 lakh"]
    assert got["range"] == [2, 20] and got["low"] == got["setup"] and got["one"] == "₹1 crore"
    assert got["high"] == ["₹156.8 crore", "₹64.6 crore", "₹2.4 crore"]
    assert dict(got["states"]) == dict(up=75, mp=53, br=38, mh=36, rj=28, cg=28, jh=24, hr=16, uk=13, hp=12)
    assert sum(n for _, n in got["states"]) == 323 and round(12 / 323 * 100, 1) == 3.7
    assert got["plan"] == [
        [0, "₹0", "₹0", "₹0"],
        [4, "₹8 lakh", "₹32 lakh", "₹40 lakh"],
        [12, "₹16 lakh", "₹96 lakh", "₹1.12 crore"],
    ]
    assert got["words"] == [["₹96 lakh", "₹62.72 crore"], ["₹96 लाख", "₹62.72 कोटी"], ["₹96 लाख", "₹62.72 करोड़"]]
    page = read(SITE / "SiteBusiness.jsx")
    for n in ("31,628", "358", "253", "29"):
        assert len(re.findall(rf"(?<!\d){n}(?!\d)", page)) == 3, n  # once in each language
    ids = re.findall(r'<h2 id="(\w+)-h"', page)
    assert ids == "problem who get price size years else cost risk source".split()


def test_every_link_of_the_public_pages_exists():
    app, pages = read("web/src/App.jsx"), "\n".join(read(p) for p in SITE.glob("*.jsx"))
    for to in {x.split("#")[0] for x in re.findall(r"""(?:to="|\[')(/[a-z]+(?:#\w+)?)['"]""", pages)}:
        assert f'path="{to}"' in app or f'path="{to}/' in app, to


def test_nothing_of_the_public_pages_is_in_the_offline_list():
    dist = Path("web/dist")
    if not (dist / "sw.js").exists():
        pytest.skip("the screens are not built")
    kept = re.search(r"FIRST = (\[.*?\])", read(dist / "sw.js"), re.S)[1]
    files = [f for f in re.findall(r'"(/assets/[^"]+\.(?:js|css))"', kept)]
    assert len(files) > 5
    for f in files:
        assert not re.search(r"\bs-(way|top|part|shotbox|flood)\b", read(dist / f[1:])), f


def test_render_settings_hold_no_secret_and_no_open_door(monkeypatch):
    from uvicorn.middleware.proxy_headers import _TrustedHosts

    from api import config

    text = read("render.yaml")
    docker = read("Dockerfile")  # the pictures are drawn by the user that runs the app, after its folder exists
    assert docker.index("USER app") < docker.index("RUN python tools/make_ready_pictures.py") < docker.index("CMD ")
    keys = dict(re.findall(r"- key: (\w+)[^\n]*\n\s+(sync: false|value: [^\n]+)", text))
    for k in ("DATABASE_URL", "DATA_KEY", "INDEX_KEY", "SIGNING_KEY", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"):
        assert keys[k] == "sync: false", k
    assert "://" not in text and "PUBLIC_URL" not in keys
    trust = _TrustedHosts(keys["PROXY_IPS"].removeprefix("value: "))
    assert not trust.always_trust and "10.1.2.3" in trust and "8.8.8.8" not in trust
    # a visitor who sends a made-up address in front is still seen with the real one
    assert trust.get_trusted_client_address("1.2.3.4, 49.36.10.20, 172.68.1.1, 10.0.0.7")[0] == "49.36.10.20"
    monkeypatch.delenv("PUBLIC_URL", raising=False)
    monkeypatch.setenv("RENDER_EXTERNAL_URL", "https://dastavez.onrender.com")
    assert config.public_url() == "https://dastavez.onrender.com" and config.secure_cookie()
