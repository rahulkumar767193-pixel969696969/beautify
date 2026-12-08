from typing import Optional
from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=3)
    password: str = Field(..., min_length=6)
    display_name: str = Field(default="BEATIFY Listener", min_length=1, max_length=60)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3)
    password: str = Field(..., min_length=6)


class RefreshRequest(BaseModel):
    refresh_token: str = Field(..., min_length=1)


class ProfileUpdateRequest(BaseModel):
    display_name: Optional[str] = Field(default=None, max_length=60)
    bio: Optional[str] = Field(default=None, max_length=240)
    preferred_languages: Optional[list[str]] = None
    audio_quality: Optional[str] = None
    autoplay: Optional[bool] = None


class SongMetadataPayload(BaseModel):
    id: str = Field(..., min_length=1, max_length=120)
    title: str = Field(..., min_length=1, max_length=240)
    artist_id: Optional[str] = Field(default=None, max_length=120)
    artist_name: str = Field(default="Unknown Artist", max_length=180)
    album_id: Optional[str] = Field(default=None, max_length=120)
    album_title: str = Field(default="", max_length=200)
    language: str = Field(default="hindi", max_length=40)
    genre: str = Field(default="Music", max_length=80)
    mood: str = Field(default="trending", max_length=40)
    duration_seconds: int = Field(default=0, ge=0)
    cover_url: Optional[str] = Field(default=None, max_length=500)
    provider: str = Field(default="audius", max_length=32)
    youtube_video_id: Optional[str] = Field(default=None, max_length=64)
    audius_track_id: Optional[str] = Field(default=None, max_length=64)
    audio_url: Optional[str] = Field(default=None, max_length=500)
    is_full_length: bool = True


class AlbumMetadataPayload(BaseModel):
    id: str = Field(..., min_length=1, max_length=120)
    title: str = Field(..., min_length=1, max_length=240)
    artist_id: Optional[str] = Field(default=None, max_length=120)
    artist_name: str = Field(default="Unknown Artist", max_length=180)
    genre: str = Field(default="Music", max_length=80)
    language: str = Field(default="hindi", max_length=40)
    release_year: Optional[int] = None
    cover_url: Optional[str] = Field(default=None, max_length=500)
    description: str = Field(default="", max_length=500)
    provider: str = Field(default="licensed", max_length=32)


class LikeTrackRequest(BaseModel):
    song: SongMetadataPayload


class SaveAlbumRequest(BaseModel):
    album: AlbumMetadataPayload


class ArtistMetadataPayload(BaseModel):
    id: str = Field(..., min_length=1, max_length=120)
    name: str = Field(default="Unknown Artist", max_length=180)
    genre: str = Field(default="Music", max_length=80)
    language: str = Field(default="hindi", max_length=40)
    image_url: Optional[str] = Field(default=None, max_length=500)
    bio: str = Field(default="", max_length=500)


class FollowArtistRequest(BaseModel):
    artist: Optional[ArtistMetadataPayload] = None


class PlaylistCreateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=80)
    description: str = Field(default="", max_length=240)
    language: str = Field(default="all", max_length=40)
    cover_url: Optional[str] = Field(default=None, max_length=500)
    is_public: bool = True


class PlaylistUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=80)
    description: Optional[str] = Field(default=None, max_length=240)
    is_public: Optional[bool] = None


class PlaylistSongRequest(BaseModel):
    song_id: str = Field(..., min_length=1)
    position: Optional[int] = None
    song: Optional[SongMetadataPayload] = None


class PlaylistReorderRequest(BaseModel):
    song_ids: list[str] = Field(default_factory=list)


class HistoryRecordRequest(BaseModel):
    song_id: str = Field(..., min_length=1)
    language: str = Field(default="hindi", max_length=40)
    duration_listened_seconds: int = Field(default=0, ge=0)
    song: Optional[SongMetadataPayload] = None
