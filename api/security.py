"""Passwords, codes, encryption, sessions, limits."""

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import threading
import time
from collections import defaultdict, deque

import pyotp
from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error, InvalidHashError
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from . import config

_ph = PasswordHasher()
_DUMMY = _ph.hash(secrets.token_hex(16))
SESSION_HOURS, LOCK_TRIES, LOCK_MIN = 8, 5, 15


def _key(name):
    return base64.b64decode(config.need(name))


# --- scrambling stored details (AES-GCM) ---
def enc_bytes(data: bytes, bind: bytes = b"") -> bytes:
    n = os.urandom(12)
    return n + AESGCM(_key("DATA_KEY")).encrypt(n, data, bind)


def dec_bytes(blob: bytes, bind: bytes = b"") -> bytes:
    return AESGCM(_key("DATA_KEY")).decrypt(blob[:12], blob[12:], bind)


def enc(value) -> str:
    return base64.b64encode(enc_bytes(json.dumps(value, ensure_ascii=False).encode())).decode()


def dec(blob: str | None):
    if not blob:
        return None
    try:
        return json.loads(dec_bytes(base64.b64decode(blob)))
    except (InvalidTag, ValueError):
        return None


def index(value: str) -> str:
    """Keyed fingerprint used to find a login without storing it in plain text."""
    return hmac.new(_key("INDEX_KEY"), value.strip().lower().encode(), hashlib.sha256).hexdigest()


def sha(value: str | bytes) -> str:
    return hashlib.sha256(value.encode() if isinstance(value, str) else value).hexdigest()


# --- passwords and PINs (Argon2) ---
def hash_secret(s: str) -> str:
    return _ph.hash(s)


def check_secret(h: str | None, s: str) -> bool:
    try:
        ok = _ph.verify(h or _DUMMY, s)  # same work even when the account does not exist
        return ok and h is not None
    except (Argon2Error, InvalidHashError):
        return False


COMMON = {"password", "12345678", "qwertyuiop", "dastavez", "admin", "officer", "letmein"}


def weak_password(p: str) -> bool:
    return len(p) < 10 or p.lower().strip("0123456789!@#") in COMMON or len(set(p)) < 5


def weak_pin(p: str) -> bool:
    if not re.fullmatch(r"\d{6}", p):
        return True
    d = [int(p[i + 1]) - int(p[i]) for i in range(5)]
    return len(set(p)) == 1 or set(d) == {1} or set(d) == {-1}


# --- authenticator codes ---
def new_totp() -> str:
    return pyotp.random_base32()


def totp_uri(secret, email):
    return pyotp.TOTP(secret).provisioning_uri(email, issuer_name="Dastavez")


def check_totp(secret: str, code: str, last_step: int) -> int | None:
    """Returns the time step used, or None. A code works once only."""
    t, step = pyotp.TOTP(secret), int(time.time()) // 30
    for s in (step, step - 1, step + 1):
        if s > last_step and hmac.compare_digest(t.at(s * 30), code):
            return s
    return None


def new_token() -> str:
    return secrets.token_urlsafe(32)


# --- request limits, per address, kept in memory ---
class Limiter:
    def __init__(self):
        self.hits, self.lock = defaultdict(deque), threading.Lock()

    def give_back(self, key: str):
        """A correct login does not count as a try."""
        with self.lock:
            if self.hits[key]:
                self.hits[key].pop()

    def ok(self, key: str, limit: int, seconds=60) -> bool:
        t = time.monotonic()
        with self.lock:
            q = self.hits[key]
            while q and t - q[0] > seconds:
                q.popleft()
            if len(q) >= limit:
                return False
            q.append(t)
            if len(self.hits) > 20000:
                for k in [k for k, v in self.hits.items() if not v]:
                    del self.hits[k]
            return True


limiter = Limiter()


# --- uploads: judged by content, not by name ---
def sniff(data: bytes) -> str | None:
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:5] == b"%PDF-":
        return "application/pdf"
    return None
