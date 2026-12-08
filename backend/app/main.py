from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_cors_origin_regex, get_cors_origins
from app.routers.auth import router as auth_router
from app.routers.library import router as library_router
from app.routers.music import router as music_router

app = FastAPI(
    title="BEATIFY API",
    description="Modular Audio-Only FastAPI backend for BEATIFY (Audius Open Audio, Licensed Audio Adapter, Supabase Auth & PostgreSQL).",
    version="3.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_origin_regex=get_cors_origin_regex(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(music_router)
app.include_router(auth_router)
app.include_router(library_router)


@app.get("/")
async def root():
    return {"name": "BEATIFY API", "version": "3.0.0", "status": "running", "docs": "/docs"}
