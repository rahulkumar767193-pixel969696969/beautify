from typing import Optional
from fastapi import APIRouter, Header, HTTPException

from app.models.schemas import (
    LoginRequest,
    ProfileUpdateRequest,
    RefreshRequest,
    RegisterRequest,
)
from app.services.supabase_service import SupabaseApiError, supabase_service

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


def _extract_bearer(authorization: Optional[str]) -> Optional[str]:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    return token or None


@router.get("/status")
async def auth_status():
    return {
        "supabaseConfigured": supabase_service.is_configured(),
        "mode": "supabase" if supabase_service.is_configured() else "local_session",
    }


@router.post("/register")
async def register(payload: RegisterRequest):
    if not supabase_service.is_configured():
        raise HTTPException(
            status_code=503,
            detail="Cloud authentication service is not configured.",
        )
    res = await supabase_service.register_user(
        email=payload.email,
        password=payload.password,
        display_name=payload.display_name,
    )
    if res.get("error"):
        raise HTTPException(status_code=400, detail=res["error"])
    return res


@router.post("/login")
async def login(payload: LoginRequest):
    if not supabase_service.is_configured():
        raise HTTPException(
            status_code=503,
            detail="Cloud authentication service is not configured.",
        )
    res = await supabase_service.login_user(email=payload.email, password=payload.password)
    if res.get("error"):
        raise HTTPException(status_code=401, detail=res["error"])
    return res


@router.post("/refresh")
async def refresh_session(payload: RefreshRequest):
    if not supabase_service.is_configured():
        raise HTTPException(
            status_code=503,
            detail="Supabase Auth is not configured.",
        )
    res = await supabase_service.refresh_session(payload.refresh_token)
    if res.get("error") or not res.get("access_token"):
        raise HTTPException(status_code=401, detail=res.get("error") or "Invalid refresh token.")

    user = res.get("user") or {}
    uid = user.get("id")
    token = res["access_token"]
    profile = None
    prefs = None
    if uid:
        try:
            profile, prefs = await supabase_service.ensure_profile_and_preferences(
                user_id=uid,
                display_name=user.get("display_name") or "Listener",
                access_token=token,
            )
        except SupabaseApiError:
            pass

    return {
        **res,
        "user": {
            **user,
            "display_name": (profile or {}).get("display_name") or user.get("display_name"),
            "bio": (profile or {}).get("bio") or "",
        },
        "preferred_languages": (prefs or {}).get("preferred_languages")
        or ["hindi", "telugu", "english"],
        "audio_quality": (prefs or {}).get("audio_quality") or "high",
        "autoplay": (prefs or {}).get("autoplay", True),
    }


@router.post("/logout")
async def logout(authorization: Optional[str] = Header(default=None)):
    token = _extract_bearer(authorization)
    if supabase_service.is_configured() and token:
        await supabase_service.logout_user(token)
    return {"signedOut": True}


@router.get("/me")
async def get_current_user(authorization: Optional[str] = Header(default=None)):
    token = _extract_bearer(authorization)
    if not supabase_service.is_configured():
        return {"authenticated": False, "user": None, "mode": "local_session"}
    if not token:
        return {"authenticated": False, "user": None}

    user = await supabase_service.get_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired session token")

    uid = user.get("id")
    meta = user.get("user_metadata") or {}
    email = user.get("email") or ""
    display_name = meta.get("display_name") or (email.split("@")[0] if email else "Listener")
    profile = None
    prefs = None
    if uid:
        try:
            profile, prefs = await supabase_service.ensure_profile_and_preferences(
                user_id=uid,
                display_name=display_name,
                access_token=token,
            )
        except SupabaseApiError:
            pass

    return {
        "authenticated": True,
        "user": {
            "id": uid,
            "email": email,
            "display_name": (profile or {}).get("display_name") or display_name,
            "bio": (profile or {}).get("bio") or "",
            "mode": "supabase",
        },
        "preferred_languages": (prefs or {}).get("preferred_languages")
        or ["hindi", "telugu", "english"],
        "audio_quality": (prefs or {}).get("audio_quality") or "high",
        "autoplay": (prefs or {}).get("autoplay", True),
    }


@router.patch("/profile")
async def update_profile(
    payload: ProfileUpdateRequest,
    authorization: Optional[str] = Header(default=None),
):
    token = _extract_bearer(authorization)
    if not supabase_service.is_configured() or not token:
        return {
            "updated": True,
            "storage": "local",
            "profile": payload.model_dump(exclude_none=True),
        }

    user = await supabase_service.get_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired session token")

    uid = user["id"]
    profile_updates: dict = {"id": uid}
    if payload.display_name is not None:
        profile_updates["display_name"] = payload.display_name
    if payload.bio is not None:
        profile_updates["bio"] = payload.bio

    pref_updates: dict = {"user_id": uid}
    if payload.preferred_languages is not None:
        pref_updates["preferred_languages"] = payload.preferred_languages
    if payload.audio_quality is not None:
        pref_updates["audio_quality"] = payload.audio_quality
    if payload.autoplay is not None:
        pref_updates["autoplay"] = payload.autoplay

    try:
        saved_profile = None
        saved_prefs = None
        if len(profile_updates) > 1:
            saved_profile = await supabase_service.rest_upsert(
                "profiles",
                profile_updates,
                on_conflict="id",
                access_token=token,
            )
        if len(pref_updates) > 1:
            saved_prefs = await supabase_service.rest_upsert(
                "user_preferences",
                pref_updates,
                on_conflict="user_id",
                access_token=token,
            )
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    return {
        "updated": True,
        "storage": "supabase",
        "user_id": uid,
        "profile": saved_profile or profile_updates,
        "preferences": saved_prefs or pref_updates,
    }
