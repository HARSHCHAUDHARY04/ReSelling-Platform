from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from . import config
from .db import engine, init_db
from .routes import auth, listings, misc, swaps, wanted
from .seed import seed


@asynccontextmanager
async def lifespan(app: FastAPI):
    config.UPLOAD_DIR.mkdir(exist_ok=True)
    init_db()
    seed(engine)
    yield


app = FastAPI(title="GREEN · Second Life API", version="1.0.0", lifespan=lifespan)

# Bearer-token auth (no cookies), so a wildcard origin is safe and lets Expo web / LAN devices connect.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

config.UPLOAD_DIR.mkdir(exist_ok=True)
app.mount("/uploads", StaticFiles(directory=config.UPLOAD_DIR), name="uploads")

app.include_router(misc.router)
app.include_router(auth.router)
app.include_router(auth.me_router)
app.include_router(listings.router)
app.include_router(wanted.router)
app.include_router(swaps.router)
