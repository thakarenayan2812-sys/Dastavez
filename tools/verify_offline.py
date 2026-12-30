"""Check a claim PDF against a public daily proof, without our server.
python tools/verify_offline.py claim.pdf proofs/2026-12-30.json"""

import hashlib
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from engine import seal


def check(pdf: bytes, proof: dict, known_key: str | None = None) -> str:
    body = {k: proof[k] for k in ("day", "histories", "packets")}
    if seal.content_hash(body) != proof["root"] or not seal.signature_ok(
        known_key or proof["public_key"], proof["root"], proof["signature"]
    ):
        return "proof file changed"
    h = hashlib.sha256(pdf).hexdigest()
    return "match" if any(p["file"] == h for p in proof["packets"]) else "not in this proof"


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    print(check(Path(sys.argv[1]).read_bytes(), json.loads(Path(sys.argv[2]).read_text())))
