"""Shared test setup: fake keys, a fixed clock and a fresh database for every test.

No test calls Deepgram, Gemini or ElevenLabs. The keys below are fake on purpose.
"""

from datetime import datetime

import pytest

import booking_db

FAKE_SETTINGS = {
    "DEEPGRAM_API_KEY": "fake-deepgram-key",
    "GOOGLE_API_KEY": "fake-google-key",
    "ELEVENLABS_API_KEY": "fake-elevenlabs-key",
    "ELEVENLABS_VOICE_ID": "fake-voice-id",
}

# Monday 30 November 2026, 9:00 am India time. The booking window then runs from
# Monday 30 November to Sunday 13 December 2026.
FIXED_NOW = datetime(2026, 11, 30, 9, 0, tzinfo=booking_db.INDIA_TIME)


class Clock:
    """Stands in for booking_db.now_in_india. Tests move time by setting .now."""

    def __init__(self, now: datetime):
        self.now = now

    def __call__(self) -> datetime:
        return self.now


@pytest.fixture(autouse=True)
def fake_settings(monkeypatch):
    for name, value in FAKE_SETTINGS.items():
        monkeypatch.setenv(name, value)
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    monkeypatch.delenv("AGENT_MODE", raising=False)


@pytest.fixture(autouse=True)
def fresh_db(tmp_path, monkeypatch):
    """Every test gets its own empty bookings.db, so the real one is never touched."""
    db_path = tmp_path / "bookings.db"
    monkeypatch.setattr(booking_db, "DB_PATH", db_path)
    return db_path


@pytest.fixture(autouse=True)
def clock(monkeypatch):
    fixed_clock = Clock(FIXED_NOW)
    monkeypatch.setattr(booking_db, "now_in_india", fixed_clock)
    return fixed_clock
