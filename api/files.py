"""Private files. Encrypted first, then kept in the database next to the claims."""

import io
import re
import secrets
import zipfile

from engine import places, satellite, villages

from . import config
from . import security as sec
from .db import Blob, Db

satellite.LIVE = config.LIVE


def store(s, data: bytes) -> str:
    """Encrypts and saves a file as part of the same change to the database."""
    n = secrets.token_hex(20)
    s.add(Blob(name=n, data=sec.enc_bytes(data, n.encode())))
    return n


def fetch(s, n: str) -> bytes | None:
    b = s.get(Blob, re.sub(r"[^0-9a-f]", "", n))
    return sec.dec_bytes(b.data, b.name.encode()) if b else None


def drop(s, n: str | None):
    b = s.get(Blob, n) if n else None
    if b:
        s.delete(b)


# --- satellite pictures of opened villages. Public data, so not encrypted ---
def keep_scene(s, key: str):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_STORED) as z:
        for p in (config.LIVE / key).glob("*.*"):
            z.write(p, p.name)
    old = s.get(Blob, f"scene-{key}")
    if old:
        old.data = b.getvalue()
    else:
        s.add(Blob(name=f"scene-{key}", data=b.getvalue()))


def cut(v: dict) -> dict | None:
    """Pictures for a village that lies in the block that comes with the app."""
    block = satellite.scene("sina")
    w, s, e, n = villages.box_of(v)
    a, b, c, d = block.meta["bbox"]
    vb = v["bbox"]
    if not (a <= vb[0] and b <= vb[1] and vb[2] <= c and vb[3] <= d):
        return None
    return places.cut_ready(v["id"], [max(w, a), max(s, b), min(e, c), min(n, d)], config.LIVE, block)


def bring_back(key: str):
    """A new server has an empty disk. Cut the pictures again, or take them from the database."""
    with Db() as s:
        b = s.get(Blob, f"scene-{key}")
        if b:
            d = config.LIVE / key
            d.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(io.BytesIO(b.data)) as z:
                for i in z.namelist():
                    if re.fullmatch(r"[a-z_0-9-]+\.(png|json)", i):
                        (d / i).write_bytes(z.read(i))
            return
    v = villages.get(key)
    if v:
        cut(v)


satellite.bring_back = bring_back
