"""Dastavez server. Run: python manage.py run"""

import logging
import re
from html import escape
from urllib.parse import urlsplit

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response

from . import config
from . import security as sec
from . import files  # noqa: F401  (connects the village pictures)
from .routes import auth, decisions, disasters, officer, public, tools, village, villages

log = logging.getLogger("dastavez")
app = FastAPI(title="Dastavez", docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(GZipMiddleware, minimum_size=2000)
DIST = config.ROOT / "web" / "dist"
CSP = (
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tiles.openfreemap.org; font-src 'self' data:; connect-src 'self' https://tiles.openfreemap.org; "
    "worker-src 'self' blob:; media-src 'self' blob:; object-src 'none'; frame-src 'self' blob:; frame-ancestors 'self'; base-uri 'none'; form-action 'self'"
)


def refuse(code, status):
    return JSONResponse({"error": code}, status)


@app.middleware("http")
async def guard(req: Request, nxt):
    if req.url.path.startswith("/api/"):
        who, signed = (
            req.client.host if req.client else "?",
            bool(req.cookies.get("dastavez") or req.cookies.get("dastavez_farmer")),
        )
        # 60 requests a minute from one address; signed-in screens get more because one screen makes several requests
        if not sec.limiter.ok(f"{'in' if signed else 'all'}:{who}", 600 if signed else 60):
            return refuse("too_many_requests", 429)
        if req.method not in ("GET", "HEAD"):
            o = req.headers.get("origin")
            if req.headers.get("x-dastavez") != "1" or (o and urlsplit(o).netloc != req.headers.get("host")):
                return refuse("not_allowed", 403)
            if int(req.headers.get("content-length") or 0) > 16 * 1024 * 1024:
                return refuse("too_big", 413)
    try:
        res = await nxt(req)
    except Exception as e:
        log.error(
            "%s %s failed: %s",
            req.method,
            req.scope["route"].path if req.scope.get("route") else "?",
            type(e).__name__,
            exc_info=config.opt("DEBUG") == "1",
        )
        return refuse("server", 500)
    h = res.headers
    if "content-security-policy" not in h:
        h["Content-Security-Policy"] = CSP
    h["X-Content-Type-Options"], h["Referrer-Policy"], h["Permissions-Policy"] = (
        "nosniff",
        "no-referrer",
        "camera=(self), geolocation=(self), microphone=(self)",
    )
    if config.secure_cookie():
        h["Strict-Transport-Security"] = "max-age=31536000"
    if req.url.path.startswith("/api/") and "cache-control" not in h:
        h["Cache-Control"] = "no-store"
    return res


@app.exception_handler(HTTPException)
async def http_error(_, e: HTTPException):
    return refuse(e.detail if isinstance(e.detail, str) else "server", e.status_code)


@app.exception_handler(RequestValidationError)
async def bad(_, e):
    return refuse("bad_value", 422)


for x in (auth, officer, decisions, village, villages, disasters, tools, public):
    app.include_router(x.r)


@app.api_route("/api/{rest:path}", methods=["GET", "POST", "PUT", "DELETE"])
def no_api(rest: str):
    return refuse("not_found", 404)


# Windows can hold odd file types in its registry. The browser refuses scripts and sounds with a wrong type.
KINDS = {".js": "text/javascript", ".css": "text/css", ".mp3": "audio/mpeg", ".json": "application/json"}


@app.get("/audio/{path:path}")
def recording(path: str):
    """The recorded voice for farmers and witnesses. Recordings made on this computer come first, then those that came with the app."""
    for home in (config.VOICE, DIST / "audio"):
        f = (home / path).resolve()
        if f.is_file() and f.is_relative_to(home.resolve()):
            return FileResponse(f, media_type=KINDS.get(f.suffix), headers={"Cache-Control": "no-cache"})
    return Response(status_code=404)


# The public pages carry their own title, description and share picture. Witness links and all other pages do not.
SHARE = {
    "": (
        "Dastavez: flood evidence in one claim file",
        "Dastavez turns scattered flood evidence into one clear claim file for the officer.",
        "home",
    ),
    "guide": (
        "How to use Dastavez",
        "Step by step, with real screens: how officers, farmers and witnesses make a clear flood claim file.",
        "guide",
    ),
    "evidence": (
        "The evidence behind Dastavez",
        "What each source can and cannot see, how flood is measured, the measured results and every known limit.",
        "evidence",
    ),
    "how": (
        "How Dastavez works",
        "One flood claim in three parts: the farmer tells, three witnesses answer alone, the officer compares and decides.",
        "how",
    ),
    "offices": (
        "Dastavez for offices",
        "How a district could start with Dastavez, what it needs to run, how data is kept safe, and what is still open.",
        "offices",
    ),
    "business": (
        "Dastavez: business case",
        "Who would pay for Dastavez, a proposed price, the size of the market, a three year plan, the risks and the sources.",
        "business",
    ),
    "about": (
        "About Dastavez",
        "A student project made for the Incursion hackathon: the data and the technology behind it.",
        "about",
    ),
}


def public_page(path: str) -> str:
    title, about, pic = SHARE[path]
    html, home = (DIST / "index.html").read_text(encoding="utf-8"), config.public_url()
    tags = {
        "og:type": "website",
        "og:site_name": "Dastavez",
        "og:title": title,
        "og:description": about,
        "og:url": f"{home}/{path}",
        "og:image": f"{home}/share/{pic}.jpg",
        "og:image:width": "1200",
        "og:image:height": "630",
    }
    head = "".join(f'<meta property="{k}" content="{escape(v)}" />' for k, v in tags.items())
    head += '<meta name="twitter:card" content="summary_large_image" />'
    html = re.sub(r'(<meta\s+name="description"\s+content=")[^"]*', lambda m: m[1] + escape(about), html)
    return re.sub(r"<title>.*?</title>", lambda _: f"<title>{escape(title)}</title>{head}", html)


@app.get("/{path:path}")
def page(path: str):
    f = (DIST / path).resolve()
    if path and f.is_file() and f.is_relative_to(DIST.resolve()):
        fresh = path in ("sw.js", "index.html", "manifest.webmanifest")
        return FileResponse(
            f,
            media_type=KINDS.get(f.suffix),
            headers={
                "Cache-Control": "no-cache"
                if fresh
                else "public, max-age=31536000, immutable"
                if path.startswith("assets/")
                else "public, max-age=86400"
            },
        )
    if "." in path.rsplit("/", 1)[-1]:
        return Response(status_code=404)
    if not (DIST / "index.html").exists():
        return Response("The screens are not built yet. Run: cd web && npm install && npm run build", 503)
    if path.strip("/") in SHARE:
        return HTMLResponse(public_page(path.strip("/")), headers={"Cache-Control": "no-cache"})
    return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-cache"})
