import os
from pathlib import Path
from typing import Optional
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DEFAULT_LOCAL_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://beautify-coral.vercel.app",
]


def get_audius_config() -> dict[str, str]:
    return {
        "api_base": os.getenv("AUDIUS_API_BASE", "https://api.audius.co/v1").strip().rstrip("/"),
        "app_name": os.getenv("AUDIUS_APP_NAME", "BEATIFY").strip() or "BEATIFY",
        "api_key": os.getenv("AUDIUS_API_KEY", "").strip(),
    }


def get_youtube_api_key() -> str:
    return os.getenv("YOUTUBE_API_KEY", "").strip()


def get_licensed_provider_config() -> tuple[str, str]:
    return (
        os.getenv("LICENSED_PROVIDER_BASE_URL", "").strip(),
        os.getenv("LICENSED_PROVIDER_API_KEY", "").strip(),
    )


def get_supabase_config() -> dict[str, str]:
    return {
        "url": os.getenv("SUPABASE_URL", "").strip().rstrip("/"),
        "anon_key": os.getenv("SUPABASE_ANON_KEY", "").strip(),
        "service_role_key": os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip(),
    }


def get_cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "").strip()
    origins = list(DEFAULT_LOCAL_ORIGINS)
    if raw:
        for item in raw.split(","):
            origin = item.strip().rstrip("/")
            if origin and origin not in origins:
                origins.append(origin)
    return origins


def get_cors_origin_regex() -> Optional[str]:
    regex = os.getenv("CORS_ORIGIN_REGEX", "").strip()
    return regex or None


def get_cache_ttl() -> int:
    try:
        return int(os.getenv("BEATIFY_CACHE_TTL", "600"))
    except ValueError:
        return 600
