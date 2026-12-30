"""Makes the light screen images for the built-in examples."""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from engine.pictures import render
from engine.satellite import all_scenes, scene

for k in all_scenes()["scenes"]:
    if k not in ("district", "sina"):
        render(scene(k), ROOT / "web" / "public" / "sat", f"{k}_", three=k == "village")
