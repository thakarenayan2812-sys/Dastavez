"""Draws the map pictures of the villages that come with the app, so that the first visitor does not wait for them.

The Dockerfile runs this while the image is built. The app draws the same pictures by itself when they are missing.
Public satellite pictures only: no key, no database and no internet is needed.
"""

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ["DATABASE_URL"] = "sqlite://"  # never the real one

from api import config, files  # noqa: E402
from api.routes.villages import ready  # noqa: E402
from engine import pictures, satellite, villages  # noqa: E402


def main():
    for key in ready():
        if not files.cut(villages.get(key)):
            raise SystemExit(f"No pictures for {key}")
        pictures.render(satellite.scene(key), config.LIVE / key / "web")
    print(f"Pictures of {len(ready())} villages are ready")


if __name__ == "__main__":
    main()
