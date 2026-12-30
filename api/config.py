"""Settings come from .env. Nothing secret has a default value in the code."""

import base64
import os
import secrets
from pathlib import Path

from cryptography.hazmat.primitives import serialization as ser
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

ROOT = Path(__file__).resolve().parent.parent
ENV = Path(os.environ.get("DASTAVEZ_ENV", ROOT / ".env"))


def load_env():
    if ENV.exists():
        for line in ENV.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"'))


def write_env(database_url: str | None = None, public_url="http://localhost:8000") -> bool:
    """Create .env with fresh random keys. Never overwrites an existing file."""
    if ENV.exists():
        return False
    raw = Ed25519PrivateKey.generate().private_bytes(ser.Encoding.Raw, ser.PrivateFormat.Raw, ser.NoEncryption())
    b = lambda x: base64.b64encode(x).decode()
    ENV.write_text(
        f"""# Private settings. Never put this file on GitHub.
DATABASE_URL={database_url or "sqlite:///data/private/dastavez.db"}
PUBLIC_URL={public_url}
DATA_KEY={b(secrets.token_bytes(32))}
INDEX_KEY={b(secrets.token_bytes(32))}
SIGNING_KEY={b(raw)}
# Farmers can also sign in with Google. Both values come from https://console.cloud.google.com/apis/credentials
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
# Optional. Free keys. The app works without them.
ELEVENLABS_API_KEY=
GEMINI_API_KEY=
GEMINI_MODEL=gemini-flash-latest
FIRMS_MAP_KEY=
# Shown on the privacy page
CONTACT_NAME=
CONTACT_EMAIL=
HOSTING=
""",
        encoding="utf-8",
    )
    try:
        ENV.chmod(0o600)
    except OSError:
        pass
    return True


load_env()


def need(name: str) -> str:
    v = os.environ.get(name)
    if not v:
        raise SystemExit(f"{name} is missing. Run: python manage.py setup")
    return v


def opt(name: str, default="") -> str:
    return os.environ.get(name) or default


PRIVATE = Path(opt("PRIVATE_DIR", str(ROOT / "data" / "private")))
CACHE = PRIVATE / "places"
VOICE = ROOT / "data" / "voice"  # recordings made with: python manage.py voice
LIVE = PRIVATE / "villages"  # satellite pictures of opened villages; rebuilt when missing
for p in (PRIVATE, CACHE, LIVE):
    p.mkdir(parents=True, exist_ok=True)


def public_url() -> str:
    # Render tells the app its own address
    return opt("PUBLIC_URL", opt("RENDER_EXTERNAL_URL", "http://localhost:8000")).rstrip("/")


def secure_cookie() -> bool:
    return public_url().startswith("https://")
