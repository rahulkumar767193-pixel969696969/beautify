from typing import Any, Optional
from fastapi import APIRouter, Body, Header, HTTPException

from app.models.schemas import (
    FollowArtistRequest,
    HistoryRecordRequest,
    LikeTrackRequest,
    PlaylistCreateRequest,
    PlaylistReorderRequest,
    PlaylistSongRequest,
    PlaylistUpdateRequest,
    SaveAlbumRequest,
)
from app.services.supabase_service import SupabaseApiError, supabase_service

router = APIRouter(prefix="/api/v1/library", tags=["library"])


def _extract_bearer(authorization: Optional[str]) -> Optional[str]:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    return token or None


async def _require_supabase_user(authorization: Optional[str]) -> tuple[Optional[str], Optional[dict[str, Any]]]:
    token = _extract_bearer(authorization)
    if not supabase_service.is_configured() or not token:
        return None, None
    user = await supabase_service.get_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired session token")
    return token, user


def _map_song_row(row: Optional[dict[str, Any]]) -> Optional[dict[str, Any]]:
    if not row or not row.get("id"):
        return None
    provider = row.get("provider") or "studio_demo"
    audio_url = row.get("audio_url")
    is_legacy_video = provider == "youtube" and not audio_url
    audius_track_id = (
        row["id"][4:] if provider == "audius" and str(row["id"]).startswith("aud-") else None
    )
    return {
        "id": row["id"],
        "title": row.get("title") or "Untitled Track",
        "artistId": row.get("artist_id"),
        "artistName": row.get("artist_name") or "Unknown Artist",
        "albumId": row.get("album_id"),
        "albumTitle": row.get("album_title") or "",
        "language": row.get("language") or "hindi",
        "genre": row.get("genre") or "Music",
        "mood": row.get("mood") or "trending",
        "duration": int(row.get("duration_seconds") or 0),
        "cover": row.get("cover_url") or "/covers/album-1.jpg",
        "sourceType": "legacy_video" if is_legacy_video else provider,
        "playbackMode": "unavailable" if is_legacy_video else "full_audio",
        "audiusTrackId": audius_track_id,
        "audioUrl": audio_url,
        "isFullLength": False if is_legacy_video else bool(row.get("is_full_length", True)),
    }


def _map_album_row(row: Optional[dict[str, Any]]) -> Optional[dict[str, Any]]:
    if not row or not row.get("id"):
        return None
    return {
        "id": row["id"],
        "title": row.get("title") or "Untitled Album",
        "artistId": row.get("artist_id"),
        "artistName": row.get("artist_name") or "Unknown Artist",
        "genre": row.get("genre") or "Music",
        "language": row.get("language") or "hindi",
        "year": row.get("release_year") or 2026,
        "cover": row.get("cover_url") or "/covers/album-1.jpg",
        "description": row.get("description") or "",
    }


@router.get("/state")
async def get_library_state(authorization: Optional[str] = Header(default=None)):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "synced": False}

    uid = user["id"]
    try:
        likes = await supabase_service.rest_select(
            "liked_songs",
            {"user_id": f"eq.{uid}", "select": "song_id,liked_at,songs(*)", "order": "liked_at.desc"},
            access_token=token,
        )
        follows = await supabase_service.rest_select(
            "follows",
            {"user_id": f"eq.{uid}", "select": "artist_id,followed_at", "order": "followed_at.desc"},
            access_token=token,
        )
        playlists = await supabase_service.rest_select(
            "playlists",
            {"user_id": f"eq.{uid}", "select": "*", "order": "created_at.desc"},
            access_token=token,
        )
        saved_albums = await supabase_service.rest_select(
            "saved_albums",
            {"user_id": f"eq.{uid}", "select": "album_id,saved_at,albums(*)", "order": "saved_at.desc"},
            access_token=token,
        )
        liked_playlists = await supabase_service.rest_select(
            "liked_playlists",
            {"user_id": f"eq.{uid}", "select": "playlist_id,liked_at", "order": "liked_at.desc"},
            access_token=token,
        )
        history = await supabase_service.rest_select(
            "listening_history",
            {
                "user_id": f"eq.{uid}",
                "select": "id,song_id,language,duration_listened_seconds,played_at,songs(*)",
                "order": "played_at.desc",
                "limit": "100",
            },
            access_token=token,
        )
        prefs_rows = await supabase_service.rest_select(
            "user_preferences",
            {"user_id": f"eq.{uid}", "select": "*"},
            access_token=token,
        )

        # Fetch playlist_songs for each user playlist
        tracks_map: dict[str, dict[str, Any]] = {}
        albums_map: dict[str, dict[str, Any]] = {}

        for row in likes:
            mapped = _map_song_row(row.get("songs"))
            if mapped:
                tracks_map[mapped["id"]] = mapped

        for row in saved_albums:
            mapped_album = _map_album_row(row.get("albums"))
            if mapped_album:
                albums_map[mapped_album["id"]] = mapped_album

        playlist_ids = [pl["id"] for pl in playlists if pl.get("id")]
        songs_by_playlist: dict[str, list[dict[str, Any]]] = {pid: [] for pid in playlist_ids}
        if playlist_ids:
            in_list = ",".join(playlist_ids)
            all_pl_songs = await supabase_service.rest_select(
                "playlist_songs",
                {
                    "playlist_id": f"in.({in_list})",
                    "select": "playlist_id,song_id,position,songs(*)",
                    "order": "position.asc",
                },
                access_token=token,
            )
            for ps in all_pl_songs:
                pid = ps.get("playlist_id")
                if pid in songs_by_playlist:
                    songs_by_playlist[pid].append(ps)

        hydrated_playlists = []
        for pl in playlists:
            pl_id = pl["id"]
            pl_songs = songs_by_playlist.get(pl_id, [])
            track_ids = []
            for ps in pl_songs:
                track_ids.append(ps["song_id"])
                mapped = _map_song_row(ps.get("songs"))
                if mapped:
                    tracks_map[mapped["id"]] = mapped
            hydrated_playlists.append(
                {
                    "id": pl_id,
                    "title": pl.get("title") or "Untitled Playlist",
                    "description": pl.get("description") or "",
                    "cover": pl.get("cover_url") or "/covers/playlist-custom.jpg",
                    "owner": "You",
                    "language": pl.get("language") or "all",
                    "isPublic": bool(pl.get("is_public", True)),
                    "isUserCreated": True,
                    "createdAt": pl.get("created_at"),
                    "trackIds": track_ids,
                }
            )

        hydrated_history = []
        for h in history:
            song_data = _map_song_row(h.get("songs"))
            if song_data:
                tracks_map[song_data["id"]] = song_data
            hydrated_history.append(
                {
                    "id": h["id"],
                    "trackId": h["song_id"],
                    "title": (song_data or {}).get("title") or h["song_id"],
                    "artistName": (song_data or {}).get("artistName") or "BEATIFY Artist",
                    "cover": (song_data or {}).get("cover") or "/covers/album-1.jpg",
                    "language": h.get("language") or (song_data or {}).get("language") or "hindi",
                    "durationSeconds": int(h.get("duration_listened_seconds") or 25),
                    "playedAt": h.get("played_at"),
                }
            )

        prefs = prefs_rows[0] if prefs_rows else {}
        return {
            "storage": "supabase",
            "synced": True,
            "likedSongIds": [r["song_id"] for r in likes],
            "followedArtistIds": [r["artist_id"] for r in follows],
            "savedAlbumIds": [r["album_id"] for r in saved_albums],
            "likedPlaylistIds": [r["playlist_id"] for r in liked_playlists],
            "playlists": hydrated_playlists,
            "history": hydrated_history,
            "tracks": list(tracks_map.values()),
            "albums": list(albums_map.values()),
            "preferences": {
                "preferredLanguages": prefs.get("preferred_languages") or ["hindi", "telugu", "english"],
                "audioQuality": prefs.get("audio_quality") or "high",
                "autoplay": prefs.get("autoplay", True),
            },
        }
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.post("/likes")
async def like_track(
    payload: LikeTrackRequest,
    authorization: Optional[str] = Header(default=None),
):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "liked": True, "song_id": payload.song.id}

    try:
        await supabase_service.ensure_song_metadata(payload.song.model_dump(), access_token=token)
        await supabase_service.rest_upsert(
            "liked_songs",
            {"user_id": user["id"], "song_id": payload.song.id},
            on_conflict="user_id,song_id",
            access_token=token,
            ignore_duplicates=True,
        )
        return {"storage": "supabase", "liked": True, "song_id": payload.song.id}
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.delete("/likes/{song_id}")
async def unlike_track(
    song_id: str,
    authorization: Optional[str] = Header(default=None),
):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "liked": False, "song_id": song_id}

    try:
        await supabase_service.rest_delete(
            "liked_songs",
            {"user_id": f"eq.{user['id']}", "song_id": f"eq.{song_id}"},
            access_token=token,
        )
        return {"storage": "supabase", "liked": False, "song_id": song_id}
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.post("/albums")
async def save_album(
    payload: SaveAlbumRequest,
    authorization: Optional[str] = Header(default=None),
):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "saved": True, "album_id": payload.album.id}

    try:
        await supabase_service.ensure_album_metadata(payload.album.model_dump(), access_token=token)
        await supabase_service.rest_upsert(
            "saved_albums",
            {"user_id": user["id"], "album_id": payload.album.id},
            on_conflict="user_id,album_id",
            access_token=token,
            ignore_duplicates=True,
        )
        return {"storage": "supabase", "saved": True, "album_id": payload.album.id}
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.delete("/albums/{album_id}")
async def remove_saved_album(
    album_id: str,
    authorization: Optional[str] = Header(default=None),
):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "saved": False, "album_id": album_id}

    try:
        await supabase_service.rest_delete(
            "saved_albums",
            {"user_id": f"eq.{user['id']}", "album_id": f"eq.{album_id}"},
            access_token=token,
        )
        return {"storage": "supabase", "saved": False, "album_id": album_id}
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.post("/follows/{artist_id}")
async def follow_artist(
    artist_id: str,
    payload: Optional[FollowArtistRequest] = Body(default=None),
    authorization: Optional[str] = Header(default=None),
):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "followed": True, "artist_id": artist_id}

    try:
        artist_meta = (
            payload.artist.model_dump()
            if payload and payload.artist
            else {"id": artist_id, "name": artist_id}
        )
        await supabase_service.ensure_artist_metadata(artist_meta, access_token=token)
        await supabase_service.rest_upsert(
            "follows",
            {"user_id": user["id"], "artist_id": artist_id},
            on_conflict="user_id,artist_id",
            access_token=token,
            ignore_duplicates=True,
        )
        return {"storage": "supabase", "followed": True, "artist_id": artist_id}
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.delete("/follows/{artist_id}")
async def unfollow_artist(
    artist_id: str,
    authorization: Optional[str] = Header(default=None),
):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "followed": False, "artist_id": artist_id}

    try:
        await supabase_service.rest_delete(
            "follows",
            {"user_id": f"eq.{user['id']}", "artist_id": f"eq.{artist_id}"},
            access_token=token,
        )
        return {"storage": "supabase", "followed": False, "artist_id": artist_id}
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.post("/playlists/{playlist_id}/save")
async def save_playlist_to_library(
    playlist_id: str,
    authorization: Optional[str] = Header(default=None),
):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "saved": True, "playlist_id": playlist_id}

    try:
        await supabase_service.rest_upsert(
            "liked_playlists",
            {"user_id": user["id"], "playlist_id": playlist_id},
            on_conflict="user_id,playlist_id",
            access_token=token,
            ignore_duplicates=True,
        )
        return {"storage": "supabase", "saved": True, "playlist_id": playlist_id}
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.delete("/playlists/{playlist_id}/save")
async def remove_saved_playlist(
    playlist_id: str,
    authorization: Optional[str] = Header(default=None),
):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "saved": False, "playlist_id": playlist_id}

    try:
        await supabase_service.rest_delete(
            "liked_playlists",
            {"user_id": f"eq.{user['id']}", "playlist_id": f"eq.{playlist_id}"},
            access_token=token,
        )
        return {"storage": "supabase", "saved": False, "playlist_id": playlist_id}
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.post("/playlists")
async def create_playlist(
    payload: PlaylistCreateRequest,
    authorization: Optional[str] = Header(default=None),
):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "playlist": payload.model_dump()}

    try:
        row = await supabase_service.rest_insert(
            "playlists",
            {
                "user_id": user["id"],
                "title": payload.title,
                "description": payload.description,
                "cover_url": payload.cover_url or "/covers/playlist-custom.jpg",
                "language": payload.language,
                "is_public": payload.is_public,
            },
            access_token=token,
        )
        return {
            "storage": "supabase",
            "playlist": {
                "id": row["id"],
                "title": row["title"],
                "description": row.get("description") or "",
                "cover": row.get("cover_url") or "/covers/playlist-custom.jpg",
                "owner": "You",
                "language": row.get("language") or "all",
                "isPublic": bool(row.get("is_public", True)),
                "isUserCreated": True,
                "createdAt": row.get("created_at"),
                "trackIds": [],
            },
        }
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.patch("/playlists/{playlist_id}")
async def update_playlist(
    playlist_id: str,
    payload: PlaylistUpdateRequest,
    authorization: Optional[str] = Header(default=None),
):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "playlist_id": playlist_id, "updated": True}

    updates = payload.model_dump(exclude_none=True)
    if not updates:
        return {"storage": "supabase", "playlist_id": playlist_id, "updated": True}

    try:
        rows = await supabase_service.rest_update(
            "playlists",
            {"id": f"eq.{playlist_id}", "user_id": f"eq.{user['id']}"},
            updates,
            access_token=token,
        )
        return {"storage": "supabase", "playlist": rows[0] if rows else None}
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.delete("/playlists/{playlist_id}")
async def delete_playlist(
    playlist_id: str,
    authorization: Optional[str] = Header(default=None),
):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "playlist_id": playlist_id, "deleted": True}

    try:
        await supabase_service.rest_delete(
            "playlists",
            {"id": f"eq.{playlist_id}", "user_id": f"eq.{user['id']}"},
            access_token=token,
        )
        return {"storage": "supabase", "playlist_id": playlist_id, "deleted": True}
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.post("/playlists/{playlist_id}/songs")
async def add_song_to_playlist(
    playlist_id: str,
    payload: PlaylistSongRequest,
    authorization: Optional[str] = Header(default=None),
):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "playlist_id": playlist_id, "song_id": payload.song_id}

    try:
        if payload.song:
            await supabase_service.ensure_song_metadata(payload.song.model_dump(), access_token=token)

        position = payload.position
        if position is None:
            existing = await supabase_service.rest_select(
                "playlist_songs",
                {"playlist_id": f"eq.{playlist_id}", "select": "position", "order": "position.desc", "limit": "1"},
                access_token=token,
            )
            position = (existing[0]["position"] + 1) if existing else 0

        await supabase_service.rest_upsert(
            "playlist_songs",
            {
                "playlist_id": playlist_id,
                "song_id": payload.song_id,
                "position": position,
                "added_by": user["id"],
            },
            on_conflict="playlist_id,song_id",
            access_token=token,
            ignore_duplicates=True,
        )
        return {
            "storage": "supabase",
            "playlist_id": playlist_id,
            "song_id": payload.song_id,
            "status": "added",
        }
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.delete("/playlists/{playlist_id}/songs/{song_id}")
async def remove_song_from_playlist(
    playlist_id: str,
    song_id: str,
    authorization: Optional[str] = Header(default=None),
):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "playlist_id": playlist_id, "song_id": song_id}

    try:
        await supabase_service.rest_delete(
            "playlist_songs",
            {"playlist_id": f"eq.{playlist_id}", "song_id": f"eq.{song_id}"},
            access_token=token,
        )
        return {
            "storage": "supabase",
            "playlist_id": playlist_id,
            "song_id": song_id,
            "status": "removed",
        }
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.put("/playlists/{playlist_id}/reorder")
async def reorder_playlist_songs(
    playlist_id: str,
    payload: PlaylistReorderRequest,
    authorization: Optional[str] = Header(default=None),
):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "playlist_id": playlist_id, "song_ids": payload.song_ids}

    try:
        for idx, song_id in enumerate(payload.song_ids):
            await supabase_service.rest_update(
                "playlist_songs",
                {"playlist_id": f"eq.{playlist_id}", "song_id": f"eq.{song_id}"},
                {"position": idx},
                access_token=token,
            )
        return {
            "storage": "supabase",
            "playlist_id": playlist_id,
            "song_ids": payload.song_ids,
            "status": "reordered",
        }
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.post("/history")
async def record_history(
    payload: HistoryRecordRequest,
    authorization: Optional[str] = Header(default=None),
):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "recorded": True}

    try:
        if payload.song:
            await supabase_service.ensure_song_metadata(payload.song.model_dump(), access_token=token)

        row = await supabase_service.rest_insert(
            "listening_history",
            {
                "user_id": user["id"],
                "song_id": payload.song_id,
                "language": payload.language,
                "duration_listened_seconds": payload.duration_listened_seconds,
            },
            access_token=token,
        )
        return {"storage": "supabase", "recorded": True, "entry": row}
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)


@router.delete("/history")
async def clear_history(authorization: Optional[str] = Header(default=None)):
    token, user = await _require_supabase_user(authorization)
    if not token or not user:
        return {"storage": "local", "cleared": True}

    try:
        await supabase_service.rest_delete(
            "listening_history",
            {"user_id": f"eq.{user['id']}"},
            access_token=token,
        )
        return {"storage": "supabase", "cleared": True}
    except SupabaseApiError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
