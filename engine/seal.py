"""Hash chain, signature and checks. The seal shows that something changed. It cannot stop a change,
and it cannot tell whether the original answer was true."""

import base64
import hashlib
import json

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

ZERO = "0" * 64


def canonical(obj) -> bytes:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def chain_hash(prev: str, body: dict) -> str:
    return hashlib.sha256(prev.encode() + canonical(body)).hexdigest()


def check_chain(events: list[dict]) -> bool:
    prev = ZERO
    for i, e in enumerate(events, 1):
        body = {k: e[k] for k in ("claim", "seq", "type", "actor", "at", "data")}
        if e["seq"] != i or e["prev_hash"] != prev or chain_hash(prev, body) != e["hash"]:
            return False
        prev = e["hash"]
    return True


def content_hash(content: dict) -> str:
    return hashlib.sha256(canonical(content)).hexdigest()


def packet_hash(packet_id: str, c_hash: str, event_hash: str) -> str:
    return hashlib.sha256(f"{packet_id}|{c_hash}|{event_hash}".encode()).hexdigest()


def sign(key_b64: str, message: str) -> str:
    return base64.b64encode(
        Ed25519PrivateKey.from_private_bytes(base64.b64decode(key_b64)).sign(message.encode())
    ).decode()


def public_key(key_b64: str) -> str:
    return base64.b64encode(
        Ed25519PrivateKey.from_private_bytes(base64.b64decode(key_b64)).public_key().public_bytes_raw()
    ).decode()


def signature_ok(pub_b64: str, message: str, sig_b64: str) -> bool:
    try:
        Ed25519PublicKey.from_public_bytes(base64.b64decode(pub_b64)).verify(
            base64.b64decode(sig_b64), message.encode()
        )
        return True
    except (InvalidSignature, ValueError):
        return False
