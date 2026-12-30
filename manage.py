#!/usr/bin/env python3
"""Dastavez commands. The simplest one:  python manage.py start"""

import argparse
import base64
import datetime as dt
import getpass
import json
import os
import secrets
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)


def tables(owner=None, role=None):
    from api.db import create_tables

    create_tables(owner or os.environ.get("OWNER_DATABASE_URL"), role or os.environ.get("APP_ROLE"))


def seed(live=False, real_villages=None) -> dict:
    """Load the sample village into an empty database. Returns the new test logins (random every time)."""
    from sqlalchemy import select

    from api import security as sec
    from api import service as sv
    from api.db import Area, Attestation, Consent, Evidence, Form, Parcel, PastClaim, User, Witness, cover_for, now
    from api import files, sample
    from api.routes import villages as vil
    from engine import photos

    D = json.loads((ROOT / "data/seed.json").read_text(encoding="utf-8"))
    fc = json.loads((ROOT / "data/parcels.geojson").read_text(encoding="utf-8"))["features"]
    S, roles = ROOT / "data/samples", ("neighbour1", "neighbour2", "official")
    with sv.write() as s:
        if s.scalars(select(Area)).first():
            raise SystemExit("The database already holds data. Sample data loads into an empty database only.")
        a = Area(**D["area"], opened_at=now() - dt.timedelta(days=1))
        s.add(a)
        s.flush()
        cover_for(s, a)
        P = {}
        for f in fc:
            ring = f["geometry"]["coordinates"][0]
            p = Parcel(area=a.code, geojson=json.dumps(f["geometry"]), area_ha=sv.area_ha(ring))
            s.add(p)
            s.flush()
            if f["properties"].get("claim"):
                P[f["properties"]["claim"]] = p
        pin = next(x for x in iter(lambda: f"{secrets.randbelow(10**6):06d}", None) if not sec.weak_pin(x))
        pw = secrets.token_urlsafe(12)
        u = User(
            role="farmer",
            login_index=sec.index("0000000002"),
            login_enc=sec.enc("0000000002"),
            name_enc=sec.enc("Savita"),
            secret_hash=sec.hash_secret(pin),
            backup_hashes=[],
        )
        s.add(u)
        j = User(
            role="officer",
            kind="main",
            login_index=sec.index("officer"),
            login_enc=sec.enc("officer"),
            name_enc=sec.enc("Test Officer"),
            secret_hash=sec.hash_secret(pw),
            skip_totp=True,
            backup_hashes=[],
        )
        s.add(j)
        s.flush()
        look = sv.view(s, a.code)
        for i, c in enumerate(D["claims"], 1):
            p = P[c.get("parcel", c["id"])]
            paper = c.get("source") == "paper"
            kw = {}
            if paper:
                s.add(Form(no=f"F-{i:04d}", area=a.code, lang="mr", event=look.event))
                s.flush()
                kw = {"source": "paper", "form_no": f"F-{i:04d}", "thumbprint": True}
            x = sv.new_claim(
                s,
                a,
                {"name": c["name"], "name_mr": c["name_mr"], "mobile": f"{i:010d}"},
                c["crop"],
                p,
                "sample",
                sample=True,
                farmer_user=u.id if c.get("account") else None,
                **kw,
            )
            assert x.id == c["id"]
            x.created_at = now() - dt.timedelta(days=4, hours=i)  # sample claims are not shown as new
            own = {
                "claim_id": x.id,
                "user_id": u.id if c.get("account") else None,
                "person": "farmer",
                "language": "mr",
            }
            s.add(Consent(**own))
            s.add(Consent(**own, purpose=sv.DECLARATION))
            sv.add_event(s, x, "consent_given", "sample", person="farmer", on="paper" if paper else "phone")
            sv.add_event(s, x, "declaration_given", "sample", on="paper" if paper else "phone")
            data = (S / f"photo_{c.get('photo', c['id'])}.jpg").read_bytes()
            r = photos.read(data)
            s.add(
                Evidence(
                    claim_id=x.id,
                    kind="photo",
                    file=files.store(s, data),
                    mime="image/jpeg",
                    sha256=sec.sha(data),
                    phash=r["phash"],
                    lon=r["lon"],
                    lat=r["lat"],
                    taken_at=r["taken_at"],
                    loc_source="photo",
                    distance_m=sv.metres_to(sv.ring_of(p), r["lon"], r["lat"]),
                    mark="",
                    by="sample",
                )
            )
            sv.add_event(s, x, "photo_added", "sample", file=sec.sha(data), doc="", mark="", place="photo")
            if c.get("paper"):
                kind, name = c["paper"]
                data = (S / name).read_bytes()
                have = {
                    "name": c["name_mr"] if name != "seed_bill_baban.png" else c["name"],
                    "area_ha": p.area_ha,
                    "season": "kharif-2025",
                }
                s.add(
                    Evidence(
                        claim_id=x.id,
                        kind="paper",
                        doc_type=kind,
                        file=files.store(s, data),
                        mime="image/png",
                        sha256=sec.sha(data),
                        mark="checked",
                        read_enc=sec.enc(have),
                        by="sample",
                    )
                )
                sv.add_event(s, x, "paper_added", "sample", file=sec.sha(data), doc=kind, mark="checked", place="")
            for role, w in zip(roles, [] if live and c["id"] == "DZ-002" else c["w"]):
                k = Witness(claim_id=x.id, role=role)
                s.add(k)
                s.flush()
                s.add(
                    Attestation(
                        witness_id=k.id,
                        claim_id=x.id,
                        flood=w[0],
                        damage=w[1],
                        **sv.grower(x, {"named": c["name_mr"], "other": "गणेश"}.get(w[2])),
                        answer_id=secrets.token_hex(12),
                        via="paper" if paper else "phone",
                        entered_by="Sample" if paper else None,
                    )
                )
                s.add(Consent(claim_id=x.id, person=role, language="mr"))
                sv.add_event(
                    s,
                    x,
                    "witness_answered",
                    "sample",
                    role=role,
                    via="paper" if paper else "phone",
                    flood=w[0],
                    damage=w[1],
                    grower=w[2],
                )
        for p in s.scalars(select(Parcel)).all():
            sv.measure(s, p, look)  # so the first screen opens fast
        for h in D["past"]:
            s.add(PastClaim(parcel_id=P[h.pop("claim")].id, **h))
        sample.fill(s, a, skip={c["name"] for c in D["claims"]})
        access = [{"village": D["area"]["name_en"]} | vil.add_login(s, a)]
    todo = vil.ready() if real_villages is None else vil.ready()[:real_villages]
    for i, vid in enumerate(todo, 1):  # real villages whose satellite pictures come with the app
        v = vil.villages.get(vid)
        print(f"  Opening village {i} of {len(todo)}: {v['name']}, {v['taluka']}", flush=True)
        files.cut(v)
        with sv.write() as s:
            x, login = vil.make_area(s, v, "2025-09-30")
            sample.claims(s, x)
            access.append({"village": f"{v['name']}, {v['taluka']}"} | login)
    return {"officer": "officer", "password": pw, "farmer": "0000000002", "pin": pin, "villages": access}


def google(_):
    """Says what is still missing before farmers can use Google. Never prints the secret."""
    from api import config
    from api.routes.auth import google_on

    print("  Address to paste in Google Cloud, under 'Authorised redirect URIs':")
    print(f"    {config.public_url()}/api/google/back")
    for k in ("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"):
        print(f"  {k:<22} {'set' if config.opt(k) else 'missing, add it to .env'}")
    print("  Google button:", "on" if google_on() else "off until both are set and the app is started again")


def more_samples(_):
    """Adds the made-up farmers and claims that are missing. Nothing that exists is changed or removed."""
    tables()
    from api import sample

    for name, people, claims in sample.fill_all():
        print(f"  {name:<22} {people:>3} people and {claims:>3} claims added", flush=True)


def save_logins(L):
    from api import config

    f = config.PRIVATE / "FIRST_LOGIN.txt"
    f.write_text(
        f"""Dastavez test logins (made on this computer, random, not on GitHub)

Main officer (opens every village)   {config.public_url()}/login
  Login ID     {L["officer"]}
  Password     {L["password"]}

Village offices (each one sees only its own village)   {config.public_url()}/login
{chr(10).join(f"  {x['village']:<28} {x['login']:<26} {x['password']}" for x in L["villages"])}

Sample farmer (Savita)   {config.public_url()}/farmer
  Mobile       {L["farmer"]}
  PIN          {L["pin"]}

All people, plots and claims are made up. The village edges and satellite pictures are real.

Admin: run   python manage.py create-admin
""",
        encoding="utf-8",
    )
    try:
        f.chmod(0o600)
    except OSError:
        pass
    print(f.read_text(encoding="utf-8"))
    print(f"Saved in {f}")


def create_admin(a):
    import qrcode

    from api import security as sec
    from api import service as sv
    from api.db import User

    email = a.email or input("Admin email: ").strip()
    name = a.name or input("Your name: ").strip()
    p = getpass.getpass("New password (10 or more characters): ")
    if sec.weak_password(p):
        raise SystemExit("That password is too easy. Use 10 or more characters.")
    if getpass.getpass("Same password again: ") != p:
        raise SystemExit("The two passwords are different.")
    k = sec.new_totp()
    q = qrcode.QRCode(border=1)
    q.add_data(sec.totp_uri(k, email))
    q.print_ascii(invert=True)
    print("Scan this with an authenticator app, or type this key:", k)
    step = sec.check_totp(k, input("6-digit code from the app: ").replace(" ", ""), 0)
    if not step:
        raise SystemExit("Wrong code. Nothing was saved. Run the command again.")
    codes = [secrets.token_hex(5) for _ in range(8)]
    with sv.write() as s:
        s.add(
            User(
                role="admin",
                login_index=sec.index(email),
                login_enc=sec.enc(email.lower()),
                name_enc=sec.enc(name),
                secret_hash=sec.hash_secret(p),
                totp_enc=sec.enc(k),
                totp_last=step,
                backup_hashes=[sec.sha(c) for c in codes],
            )
        )
    print("\nAdmin account ready. Write down these one-time backup codes. They are shown once:\n  " + "  ".join(codes))


def publish(a):
    from api import service as sv
    from api.routes.public import daily_proof

    day = a.day or dt.datetime.now(dt.timezone.utc).date().isoformat()
    out = ROOT / "proofs"
    out.mkdir(exist_ok=True)
    with sv.Db() as s:
        d = daily_proof(s, day)
    f = out / f"{day}.json"
    f.write_text(json.dumps(d, indent=1), encoding="utf-8")
    print(f"Wrote {f}: {len(d['packets'])} claim files, {len(d['histories'])} histories")
    if a.push:
        for c in (["git", "add", str(f)], ["git", "commit", "-m", f"Daily proof {day}"], ["git", "push"]):
            subprocess.run(c, check=True)


def erase_due(_):
    from sqlalchemy import select

    from api import service as sv
    from api.db import Claim
    from api.routes.village import erase_claim

    with sv.write() as s:
        L = s.scalars(select(Claim).where(Claim.state == "closed", Claim.erase_on <= sv.today())).all()
        for c in L:
            erase_claim(s, c, "erase-due")
    print(f"Erased {len(L)} closed claims whose date has come.")


def backup(a, quiet=False):
    from sqlalchemy import select

    from api import config
    from api import security as sec
    from api.db import Base, engine

    J = lambda v: (
        {"_t": v.isoformat()}
        if isinstance(v, dt.datetime)
        else {"_b": base64.b64encode(v).decode()}
        if isinstance(v, bytes)
        else v
    )
    with engine.connect() as c:
        d = {
            t.name: [{k: J(v) for k, v in r._mapping.items()} for r in c.execute(select(t))]
            for t in Base.metadata.sorted_tables
        }
    f = Path(a.file or config.PRIVATE / f"backup_{dt.date.today()}.dzb")
    f.write_bytes(sec.enc_bytes(json.dumps(d).encode(), b"backup"))
    if not quiet:
        print(f"Encrypted backup: {f}. Keep .env separately; without it the backup cannot be opened.")


def restore(a):
    from sqlalchemy import func, insert, select, text

    from api import security as sec
    from api.db import Area, Base, engine

    d = json.loads(sec.dec_bytes(Path(a.file).read_bytes(), b"backup"))
    tables()
    J = lambda v: (
        dt.datetime.fromisoformat(v["_t"])
        if isinstance(v, dict) and "_t" in v
        else base64.b64decode(v["_b"])
        if isinstance(v, dict) and "_b" in v
        else v
    )
    with engine.begin() as c:
        if c.execute(select(func.count()).select_from(Area)).scalar():
            raise SystemExit("Restore needs an empty database.")
        for t in Base.metadata.sorted_tables:
            if d.get(t.name):
                c.execute(insert(t), [{k: J(v) for k, v in r.items()} for r in d[t.name]])
            if engine.dialect.name == "postgresql" and "id" in t.c and str(t.c.id.type) == "INTEGER":
                c.execute(
                    text(
                        f"SELECT setval(pg_get_serial_sequence('{t.name}','id'), COALESCE((SELECT MAX(id) FROM {t.name}),1))"
                    )
                )
    tables()  # a copy from an older version gets its disaster records here
    print("Restored.")


def run(a):
    import uvicorn

    from api import config
    from api.db import is_pg
    from api.routes import disasters

    for k in ("DATABASE_URL", "DATA_KEY", "INDEX_KEY", "SIGNING_KEY"):
        config.need(k)
    if not is_pg or os.environ.get("OWNER_DATABASE_URL"):
        tables()  # an older database gets the tables that this version added
    if not same_keys():
        raise SystemExit("DATA_KEY is not the key that wrote this database. Copy it again from the .env file.")
    disasters.watch()  # looks again for satellite pictures that were not ready

    print(f"\nDastavez is open at {config.public_url()}   (press Ctrl+C to stop)\n")
    uvicorn.run(
        "api.main:app",
        host=a.host,
        port=a.port,
        log_level="warning",
        proxy_headers=True,
        forwarded_allow_ips=os.environ.get("PROXY_IPS", "127.0.0.1"),
        server_header=False,
        access_log=False,
    )


def neon_link(x: str) -> str:
    """Accepts what Neon shows: the plain link, or the whole psql '...' line."""
    import re

    m = re.search(r"postgres(?:ql)?://[^\s'\"]+", x)
    return m[0] if m else ""


def try_link(url: str) -> str:
    """Empty when the database answers, else one plain line about what is wrong."""
    import psycopg  # not through api.db: that would open the old database first

    try:
        with psycopg.connect(url, connect_timeout=20) as c:
            c.execute("SELECT 1")
        return ""
    except Exception as x:
        w = str(x).lower()
        if "password authentication" in w:
            return "The password in the link is wrong. Copy the link again from Neon."
        if "could not translate" in w or "getaddrinfo" in w or "resolve" in w:
            return "This address was not found. Copy the whole link again, and check the internet."
        return "The database did not answer. Check the internet and try again."


def ask_link() -> str | None:
    print(
        "\nWhere should the data be kept?\n\n"
        "  Neon (online):   open https://console.neon.tech, open your project, press Connect,\n"
        "                   copy the connection string and paste it here.\n"
        "  This computer:   just press Enter. You can move to Neon later with: python manage.py neon\n"
    )
    while True:
        x = input("Neon connection string: ").strip()
        if not x:
            return None
        u = neon_link(x)
        bad = try_link(u) if u else "That is not a connection string. It starts with postgresql://"
        if not bad:
            print("Connected to Neon.")
            return u
        print(bad)


def same_keys() -> bool:
    """Names in the database can only be read with the keys in .env that wrote them."""
    from sqlalchemy import select

    from api import security as sec
    from api.db import Db, User

    with Db() as s:
        x = s.scalars(select(User.name_enc).limit(1)).first()
    try:
        return not x or sec.dec(x) is not None
    except Exception:
        return False


def neon(a):
    """Keep the data on Neon from now on. The secret keys in .env stay the same."""
    from api import config

    if not config.ENV.exists():
        config.write_env()
    u = neon_link(a.link) if a.link else ask_link()
    if not u:
        raise SystemExit("Nothing was changed.")
    if a.link and (bad := try_link(u)):
        raise SystemExit(bad)
    lines = config.ENV.read_text(encoding="utf-8").splitlines()
    lines = [f"DATABASE_URL={u}" if x.startswith("DATABASE_URL=") else x for x in lines]
    config.ENV.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("Saved in .env. Start the app again. The first start fills the new database and takes about 2 minutes.")


def set_env(name: str, value: str):
    """Change one line in .env and keep the rest."""
    from api import config

    if not config.ENV.exists():
        config.write_env()
    L = config.ENV.read_text(encoding="utf-8").splitlines()
    new = f"{name}={value}"
    L = [new if x.startswith(f"{name}=") else x for x in L] if any(x.startswith(f"{name}=") for x in L) else [*L, new]
    config.ENV.write_text("\n".join(L) + "\n", encoding="utf-8")
    os.environ[name] = value


def play(f: Path):
    try:
        if sys.platform == "win32":
            os.startfile(f)
        else:
            subprocess.Popen(["open" if sys.platform == "darwin" else "xdg-open", str(f)], stderr=subprocess.DEVNULL)
    except OSError:
        print(f"Open this file to listen: {f}")


def voice(a):
    """The voice that reads to farmers and witnesses, from ElevenLabs. Records what is missing and can be run again at any time."""
    from api import config
    from engine import voice as v

    key = config.opt("ELEVENLABS_API_KEY")
    if not key:
        print(
            "\nYour ElevenLabs key is needed once. In ElevenLabs open Developers (or MCP and API), API Keys, Create Key.\n"
            "Give it: Text to Speech = Access, Voices = Read, User = Read. Copy the key and paste it here.\n"
            "It is saved only in the .env file on this computer. Nothing shows while you paste.\n"
        )
        key = getpass.getpass("ElevenLabs key: ").strip()
        if not key:
            raise SystemExit("Nothing was changed.")
    s = v.Studio(key)
    try:
        L = s.voices()
        if not L:
            raise SystemExit("This account shows no female voices. Check the key: Voices = Read.")
        if key != config.opt("ELEVENLABS_API_KEY"):
            set_env("ELEVENLABS_API_KEY", key)
            print("Key saved in .env.")
        jobs = [(g, x) for g, x in v.todo() if not (config.VOICE / g / f"{v.file_name(g, x)}.mp3").exists()]
        need, left = sum(len(x) for _, x in jobs), s.left()
        if not jobs:
            v.save_list(config.VOICE)
            raise SystemExit("Every sentence is already recorded.")
        print(f"\n{len(jobs)} sentences are not recorded yet, about {need:,} credits.")
        if left is not None:
            print(f"This account has {left:,} credits left this month.")
            if left < need:
                print(
                    "That is not enough for all. What farmers and witnesses hear in Marathi and Hindi is recorded first."
                )
        used = config.VOICE / "voice.txt"
        name = a.voice or (used.read_text(encoding="utf-8").strip() if used.exists() else "")
        names = {x["name"].lower(): x for x in L}
        ask = not name and not a.yes
        pick = names.get(name.lower(), L[0])
        while ask:
            print(f"\nWomen's voices: {', '.join(x['name'] for x in L)}\nTrying: {pick['name']}")
            f = config.PRIVATE / f"try_{pick['name']}.mp3"
            if not f.exists():
                f.write_bytes(s.say(pick["voice_id"], "mr", "नमस्कार! चला, अर्ज एकत्र भरूया."))
            play(f)
            x = input("Press Enter to use this voice, or type another name: ").strip().lower()
            if not x:
                break
            if x in names:
                pick = names[x]
            else:
                print("That name is not in the list.")
        config.VOICE.mkdir(parents=True, exist_ok=True)
        used.write_text(pick["name"], encoding="utf-8")
        print(f"\nRecording with {pick['name']}. You can stop with Ctrl+C and run this again later.\n")
        made, rest, why = v.record(s, pick["voice_id"], config.VOICE)
    except v.VoiceError as e:
        raise SystemExit(str(e))
    except KeyboardInterrupt:
        v.save_list(config.VOICE)
        raise SystemExit("\nStopped. Everything recorded so far is kept.")
    print(
        f"\n{made} new recordings.", "All sentences are recorded." if not rest else f"{rest} are still missing. {why}"
    )
    if rest:
        print("Until then those sentences use the device's own voice. Run this again when there are new credits.")
    print("Load the page again in the browser to hear it on the farmer pages.")


def lan_address() -> str:
    """This computer's address on the Wi-Fi, for phones nearby."""
    import socket

    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(("10.255.255.255", 1))  # nothing is sent
            return s.getsockname()[0]
        except OSError:
            return "127.0.0.1"


def show_when_ready(port: int):
    """Opens the browser once the server really answers."""
    import threading
    import time
    import urllib.request
    import webbrowser

    def go():
        for _ in range(120):
            try:
                urllib.request.urlopen(f"http://127.0.0.1:{port}/api/health", timeout=2)
                webbrowser.open(f"http://localhost:{port}")
                return
            except OSError:
                time.sleep(0.5)

    threading.Thread(target=go, daemon=True).start()


def first_fill(live=False) -> dict:
    """Load the sample villages into an empty database. Returns the new test logins."""
    from api.db import engine

    # With Docker the database is next to the app, and the app's own user may not send a whole copy
    near = engine.dialect.name != "postgresql" or os.environ.get("APP_ROLE")
    return seed(live) if near else fill_online(live)


def fill_online(live=False) -> dict:
    """A database on the internet answers each small question slowly, and the villages need thousands of them.
    So the data is made in a file on this computer and sent in one go. If sending fails, nothing is kept and it can
    be run again."""
    from sqlalchemy import select

    from api import config
    from api.db import Area, Db

    with Db() as s:
        if s.scalars(select(Area)).first():
            raise SystemExit("The database already holds data. Sample data loads into an empty database only.")
    with tempfile.TemporaryDirectory(dir=config.PRIVATE) as d:
        d = Path(d)
        env = os.environ | {
            "DATABASE_URL": f"sqlite:///{(d / 'new.db').as_posix()}",
            "OWNER_DATABASE_URL": "",
            "APP_ROLE": "",
        }
        # its own process: the app opens one database for as long as it runs
        code = "import sys, manage; manage.make_copy(sys.argv[1], sys.argv[2] == 'live')"
        if subprocess.run([sys.executable, "-c", code, str(d), "live" if live else ""], cwd=ROOT, env=env).returncode:
            raise SystemExit("The sample data could not be made. The database is still empty.")
        print("  Sending everything to the database", flush=True)
        restore(argparse.Namespace(file=str(d / "copy.dzb")))
        return json.loads((d / "logins.json").read_text(encoding="utf-8"))


def make_copy(folder: str, live: bool):
    """The first half of fill_online: the sample villages as an encrypted copy, and their logins."""
    tables()
    logins = seed(live)
    backup(argparse.Namespace(file=str(Path(folder) / "copy.dzb")), quiet=True)
    (Path(folder) / "logins.json").write_text(json.dumps(logins), encoding="utf-8")


def start(a):
    from api import config

    if a.phones:
        ip = lan_address()
        if ip.startswith("127."):
            raise SystemExit("This computer is not on a Wi-Fi network. Connect it and try again.")
        a.host, a.url = "0.0.0.0", f"http://{ip}:{a.port}"
        print(
            f"\nPhones on the same Wi-Fi can open {a.url}\n"
            "Codes on forms and witness links now use this address. If Windows asks, allow access on private networks.\n"
            "Phones share their location only with https pages, so for location use the hosted app.\n"
        )
    if a.url:
        os.environ["PUBLIC_URL"] = a.url
    if not config.ENV.exists():
        link = os.environ.get("DATABASE_URL")
        if not link and sys.stdin and sys.stdin.isatty() and not a.no_run:
            link = ask_link()
        config.write_env(
            link,
            (None if a.phones else a.url)
            or (None if a.phones else os.environ.get("PUBLIC_URL"))
            or "http://localhost:8000",
        )
        print("Made .env with new secret keys. Keep a private copy: without these keys the saved names cannot be read.")
    config.load_env()
    if "postgres" in os.environ.get("DATABASE_URL", "") and (bad := try_link(os.environ["DATABASE_URL"])):
        raise SystemExit(bad)
    tables()
    from sqlalchemy import select

    from api.db import Area, Db

    with Db() as s:
        empty = not s.scalars(select(Area)).first()
    if empty:
        print("Filling the database for the first time. This takes about 2 minutes with Neon.")
        save_logins(first_fill(a.live))
    elif not same_keys():
        raise SystemExit(
            "This database was filled from another copy of the app, with other secret keys.\n"
            "Put the .env file of that copy here, or use an empty database."
        )
    if a.open:
        show_when_ready(a.port)
    if not a.no_run:
        run(a)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    c = p.add_subparsers(dest="cmd", required=True)

    def add(n, f, h, *args):
        q = c.add_parser(n, help=h)
        q.set_defaults(f=f)
        for x, kw in args:
            q.add_argument(x, **kw)

    host, port, live = (
        ("--host", {"default": "127.0.0.1"}),
        ("--port", {"type": int, "default": int(os.environ.get("PORT") or 8000)}),
        ("--live", {"action": "store_true", "help": "leave Savita's witness answers open, to add them live"}),
    )
    add(
        "start",
        start,
        "set up everything the first time, then run",
        host,
        port,
        live,
        ("--url", {"help": "address people will open, for example https://dastavez.example.com"}),
        (
            "--phones",
            {"action": "store_true", "help": "let phones on the same Wi-Fi open the app and the printed codes"},
        ),
        ("--no-run", {"action": "store_true"}),
        ("--open", {"action": "store_true", "help": "open the browser when the server is ready"}),
    )
    add("neon", neon, "keep the data on Neon from now on", ("link", {"nargs": "?"}))
    add(
        "voice",
        voice,
        "record the voice for farmers and witnesses with ElevenLabs",
        ("--voice", {"help": "name of an ElevenLabs voice"}),
        ("--yes", {"action": "store_true", "help": "do not ask, use the first voice"}),
    )
    add("run", run, "run the server", host, port)
    add("init-db", lambda a: tables(), "make the tables")
    add("seed", lambda a: save_logins(first_fill(a.live)), "load the sample village into an empty database", live)
    add("google", google, "check the Google sign-in setup for farmers")
    add("more-samples", more_samples, "add the made-up farmers and claims that are missing")
    add("create-admin", create_admin, "make an admin account", ("--email", {}), ("--name", {}))
    add(
        "publish-proof", publish, "write today's public proof file", ("--day", {}), ("--push", {"action": "store_true"})
    )
    add("erase-due", erase_due, "erase closed claims whose date has come")
    add("backup", backup, "make an encrypted copy", ("--file", {}))
    add("restore", restore, "restore an encrypted copy into an empty database", ("file", {}))
    a = p.parse_args()
    a.f(a)


if __name__ == "__main__":
    main()
