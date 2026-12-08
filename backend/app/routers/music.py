import asyncio
from typing import Optional
from fastapi import APIRouter, HTTPException, Query

from app.providers.audius_provider import SUPPORTED_LANGUAGES, audius_provider
from app.providers.licensed_provider import licensed_provider
from app.services.supabase_service import supabase_service

router = APIRouter(prefix="/api/v1", tags=["music"])

LANGUAGE_SEARCH_PROFILES = {
    "hindi": {
        "id": "hindi",
        "name": "Hindi · Indie & Acoustic",
        "trending": "hindi indie acoustic electronic",
        "latest": "hindi chill fusion",
        "romantic": "hindi acoustic love instrumental",
        "party": "hindi electronic remix dance",
        "classics": "indian classical fusion acoustic",
        "newReleases": "new hindi indie electronic",
    },
    "telugu": {
        "id": "telugu",
        "name": "Telugu · Indie & Beats",
        "trending": "telugu indie electronic beats",
        "latest": "telugu chill soul",
        "romantic": "telugu ambient acoustic melody",
        "party": "telugu dance bass remix",
        "classics": "south indian classical acoustic",
        "newReleases": "new telugu indie music",
    },
    "english": {
        "id": "english",
        "name": "English International",
        "trending": "electronic pop synthwave indie",
        "latest": "new electronic r&b indie",
        "romantic": "chill ambient acoustic indie",
        "party": "house electronic dance bass",
        "classics": "retro synthwave lo-fi soul",
        "newReleases": "new independent electronic",
    },
    "punjabi": {
        "id": "punjabi",
        "name": "Punjabi",
        "trending": "punjabi hip hop bhangra beats",
        "latest": "punjabi trap lo-fi beats",
        "romantic": "punjabi chill acoustic",
        "party": "punjabi bhangra dance bass",
        "classics": "punjabi folk instrumental",
        "newReleases": "new punjabi indie beats",
    },
    "bhojpuri": {
        "id": "bhojpuri",
        "name": "Bhojpuri",
        "trending": "bhojpuri folk electronic beats",
        "latest": "bhojpuri folk remix",
        "romantic": "indian folk acoustic melody",
        "party": "desi folk dance dj bass",
        "classics": "traditional indian folk tabla",
        "newReleases": "desi folk indie beats",
    },
    "tamil": {
        "id": "tamil",
        "name": "Tamil",
        "trending": "tamil indie electronic ambient",
        "latest": "tamil lofi fusion",
        "romantic": "tamil acoustic piano melody",
        "party": "tamil kuthu electronic remix",
        "classics": "carnatic classical acoustic",
        "newReleases": "new tamil indie beats",
    },
    "malayalam": {
        "id": "malayalam",
        "name": "Malayalam",
        "trending": "malayalam indie chill ambient",
        "latest": "kerala indie electronic",
        "romantic": "malayalam acoustic piano rain",
        "party": "kerala folk electronic remix",
        "classics": "kerala classical instrumental",
        "newReleases": "new malayalam indie",
    },
    "kannada": {
        "id": "kannada",
        "name": "Kannada",
        "trending": "kannada indie electronic soul",
        "latest": "bengaluru indie electronic",
        "romantic": "karnataka acoustic jazz ambient",
        "party": "kannada dance electronic bass",
        "classics": "south indian classical flute",
        "newReleases": "new kannada indie",
    },
}


@router.get("/health")
async def health_check():
    return {
        "status": "ok",
        "service": "BEATIFY FastAPI",
        "audioOnly": True,
        "providers": {
            "audius": audius_provider.is_configured(),
            "licensed": licensed_provider.is_configured(),
            "youtube": False,
        },
        "supabaseConfigured": supabase_service.is_configured(),
        "supportedLanguages": list(SUPPORTED_LANGUAGES.keys()),
    }


@router.get("/providers")
async def list_providers():
    return {
        "audioOnly": True,
        "providers": [
            {
                "id": audius_provider.provider_id,
                "name": audius_provider.display_name,
                "configured": audius_provider.is_configured(),
                "playbackMode": "full_audio",
                "freeTier": True,
                "cost": "0",
                "catalogScope": "Independent & open-audio creators (no commercial film labels)",
            },
            {
                "id": licensed_provider.provider_id,
                "name": licensed_provider.display_name,
                "configured": licensed_provider.is_configured(),
                "playbackMode": "full_audio",
                "requiresKey": "LICENSED_PROVIDER_BASE_URL + LICENSED_PROVIDER_API_KEY",
            },
        ],
    }


@router.get("/audius/search")
async def audius_search(
    q: str = Query(..., min_length=1),
    language: str = Query("all"),
    latest: bool = Query(False),
    page_token: Optional[str] = Query(None),
    limit: int = Query(12, ge=1, le=25),
):
    return await audius_provider.search_tracks(
        query=q,
        language=language,
        latest=latest,
        page_token=page_token,
        limit=limit,
    )


@router.get("/search")
async def global_search(
    q: str = Query(""),
    language: str = Query("all"),
    latest: bool = Query(False),
    page_token: Optional[str] = Query(None),
    limit: int = Query(12, ge=1, le=25),
):
    clean_q = q.strip()
    if not clean_q:
        return {
            "query": "",
            "language": language,
            "audioOnly": True,
            "audius": {
                "provider": "audius",
                "configured": audius_provider.is_configured(),
                "items": [],
                "nextPageToken": None,
                "prevPageToken": None,
                "totalResults": 0,
                "error": None,
            },
            "licensed": {
                "provider": "licensed",
                "configured": licensed_provider.is_configured(),
                "items": [],
                "error": None,
            },
        }

    aud_task = audius_provider.search_tracks(
        query=clean_q,
        language=language,
        latest=latest,
        page_token=page_token,
        limit=limit,
    )
    lic_task = licensed_provider.search_tracks(
        query=clean_q,
        language=language,
        latest=latest,
        page_token=page_token,
        limit=limit,
    )

    aud_res, lic_res = await asyncio.gather(aud_task, lic_task)
    return {
        "query": clean_q,
        "language": language,
        "audioOnly": True,
        "audius": aud_res,
        "licensed": lic_res,
    }


@router.get("/languages/{lang_id}")
async def get_language_hub(
    lang_id: str,
    section: str = Query("trending"),
    page_token: Optional[str] = Query(None),
):
    key = lang_id.lower()
    if key not in LANGUAGE_SEARCH_PROFILES:
        raise HTTPException(status_code=404, detail=f"Unsupported language '{lang_id}'")

    profile = LANGUAGE_SEARCH_PROFILES[key]
    query_for_section = profile.get(section, profile["trending"])
    is_latest = section in ("latest", "newReleases")

    aud_res, lic_res = await asyncio.gather(
        audius_provider.search_tracks(
            query=query_for_section,
            language=key,
            latest=is_latest,
            page_token=page_token,
            limit=12,
        ),
        licensed_provider.search_tracks(
            query=query_for_section,
            language=key,
            latest=is_latest,
            page_token=page_token,
            limit=12,
        ),
    )

    return {
        "id": key,
        "name": profile["name"],
        "section": section,
        "audioOnly": True,
        "audius": aud_res,
        "licensed": lic_res,
    }
