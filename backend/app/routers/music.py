import asyncio
from typing import Optional
from fastapi import APIRouter, HTTPException, Query

from app.providers.licensed_provider import licensed_provider
from app.providers.youtube_provider import SUPPORTED_LANGUAGES, youtube_provider
from app.services.supabase_service import supabase_service

router = APIRouter(prefix="/api/v1", tags=["music"])

LANGUAGE_SEARCH_PROFILES = {
    "hindi": {
        "id": "hindi",
        "name": "Bollywood / Hindi",
        "trending": "Arijit Singh Bollywood Hindi hits",
        "latest": "Latest Bollywood Hindi songs 2026",
        "romantic": "Bollywood romantic Hindi love songs",
        "party": "Bollywood Hindi party dance songs",
        "classics": "Classic Bollywood retro Hindi songs",
        "newReleases": "New Bollywood film music",
    },
    "telugu": {
        "id": "telugu",
        "name": "Telugu / Tollywood",
        "trending": "Telugu Tollywood trending songs",
        "latest": "Latest Telugu songs 2026",
        "romantic": "Telugu romantic melody songs",
        "party": "Telugu mass party dance songs",
        "classics": "Old Telugu classic hit songs",
        "newReleases": "New Tollywood movie songs",
    },
    "english": {
        "id": "english",
        "name": "English International",
        "trending": "Global English pop hits official video",
        "latest": "New English pop R&B songs 2026",
        "romantic": "English romantic love songs",
        "party": "English dance club party hits",
        "classics": "Classic English 80s 90s hits",
        "newReleases": "Latest international music releases",
    },
    "punjabi": {
        "id": "punjabi",
        "name": "Punjabi",
        "trending": "Diljit Dosanjh Karan Aujla Punjabi songs",
        "latest": "Latest Punjabi songs 2026",
        "romantic": "Punjabi romantic love songs",
        "party": "Punjabi bhangra party songs",
        "classics": "Classic Punjabi folk hits",
        "newReleases": "New Punjabi pop hip hop",
    },
    "bhojpuri": {
        "id": "bhojpuri",
        "name": "Bhojpuri",
        "trending": "Bhojpuri trending hit songs",
        "latest": "Latest Bhojpuri songs 2026",
        "romantic": "Bhojpuri romantic songs",
        "party": "Bhojpuri DJ dance party songs",
        "classics": "Bhojpuri classic folk songs",
        "newReleases": "New Bhojpuri music video",
    },
    "tamil": {
        "id": "tamil",
        "name": "Tamil",
        "trending": "Anirudh AR Rahman Tamil trending songs",
        "latest": "Latest Tamil Kollywood songs 2026",
        "romantic": "Tamil romantic melody songs",
        "party": "Tamil kuthu party dance songs",
        "classics": "Ilaiyaraaja AR Rahman Tamil classics",
        "newReleases": "New Tamil movie songs",
    },
    "malayalam": {
        "id": "malayalam",
        "name": "Malayalam",
        "trending": "Malayalam trending hit songs",
        "latest": "Latest Malayalam songs 2026",
        "romantic": "Malayalam romantic melody songs",
        "party": "Malayalam dance party songs",
        "classics": "Yesudas Malayalam evergreen classics",
        "newReleases": "New Malayalam film songs",
    },
    "kannada": {
        "id": "kannada",
        "name": "Kannada",
        "trending": "Kannada Sandalwood trending songs",
        "latest": "Latest Kannada songs 2026",
        "romantic": "Kannada romantic melody songs",
        "party": "Kannada mass party dance songs",
        "classics": "Dr Rajkumar Kannada classic hits",
        "newReleases": "New Kannada movie songs",
    },
}


@router.get("/health")
async def health_check():
    return {
        "status": "ok",
        "service": "BEATIFY FastAPI",
        "providers": {
            "youtube": youtube_provider.is_configured(),
            "licensed": licensed_provider.is_configured(),
        },
        "supabaseConfigured": supabase_service.is_configured(),
        "supportedLanguages": list(SUPPORTED_LANGUAGES.keys()),
    }


@router.get("/providers")
async def list_providers():
    return {
        "providers": [
            {
                "id": youtube_provider.provider_id,
                "name": youtube_provider.display_name,
                "configured": youtube_provider.is_configured(),
                "playbackMode": "full_embed",
                "requiresKey": "YOUTUBE_API_KEY",
            },
            {
                "id": licensed_provider.provider_id,
                "name": licensed_provider.display_name,
                "configured": licensed_provider.is_configured(),
                "playbackMode": "full_audio",
                "requiresKey": "LICENSED_PROVIDER_BASE_URL + LICENSED_PROVIDER_API_KEY",
            },
        ]
    }


@router.get("/youtube/search")
async def youtube_search(
    q: str = Query(..., min_length=1),
    language: str = Query("all"),
    latest: bool = Query(False),
    page_token: Optional[str] = Query(None),
    limit: int = Query(12, ge=1, le=25),
):
    return await youtube_provider.search_tracks(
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
            "youtube": {
                "provider": "youtube",
                "configured": youtube_provider.is_configured(),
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

    yt_task = youtube_provider.search_tracks(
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

    yt_res, lic_res = await asyncio.gather(yt_task, lic_task)
    return {
        "query": clean_q,
        "language": language,
        "youtube": yt_res,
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

    yt_res, lic_res = await asyncio.gather(
        youtube_provider.search_tracks(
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
        "youtube": yt_res,
        "licensed": lic_res,
    }
