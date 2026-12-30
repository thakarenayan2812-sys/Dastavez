"""Makes .env with random database passwords for Docker. Never overwrites an existing file."""

import secrets
from pathlib import Path

f = Path(__file__).resolve().parent.parent / ".env"
if f.exists() and "DB_OWNER_PASSWORD" in f.read_text(encoding="utf-8"):
    print(".env already has the database passwords.")
else:
    with f.open("a", encoding="utf-8") as o:
        o.write(
            f"\n# Docker database passwords\nDB_OWNER_PASSWORD={secrets.token_hex(20)}\nDB_APP_PASSWORD={secrets.token_hex(20)}\n"
        )
    print("Added random database passwords to .env")
