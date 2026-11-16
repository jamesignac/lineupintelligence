import pytest
import requests

from backend import photos


@pytest.fixture
def photo_cache(tmp_path, monkeypatch):
    monkeypatch.setattr(photos, 'PHOTO_DIR', tmp_path)
    photos._refresh_photo.cache_clear()
    return tmp_path


def test_official_photo_is_downloaded_once_then_served_from_disk(photo_cache, monkeypatch):
    calls = []
    class Response:
        status_code = 200
        headers = {'Content-Type': 'image/png'}
        def __enter__(self): return self
        def __exit__(self, *args): pass
        def iter_content(self, size): yield b'\x89PNG\r\n\x1a\nphoto-fixture'
    def get(url, **kwargs):
        calls.append(url)
        assert kwargs['allow_redirects'] is False
        return Response()
    monkeypatch.setattr(photos.requests, 'get', get)
    first = photos.get_photo(1628369)
    assert first.read_bytes().startswith(b'\x89PNG')
    assert photos.get_photo(1628369) == first
    assert calls == ['https://cdn.nba.com/headshots/nba/latest/1040x760/1628369.png']


def test_unavailable_photo_has_retry_cooldown_and_never_breaks_profile(photo_cache, monkeypatch, client):
    calls = []
    def unavailable(*a, **kw):
        calls.append(1)
        raise requests.Timeout('upstream timeout')
    monkeypatch.setattr(photos.requests, 'get', unavailable)
    first = client.get('/api/players/1/photo')
    assert first.status_code == 404
    assert first.headers['cache-control'] == 'no-store'
    assert client.get('/api/players/1/photo').status_code == 404
    assert len(calls) == 1
    assert client.get('/api/players/1', params={'season':'2024-25'}).status_code == 200
    assert client.get('/api/players/999/photo').status_code == 404
    assert len(calls) == 1  # Unknown IDs never trigger provider requests.


def test_invalid_or_oversized_provider_payload_is_not_cached(photo_cache, monkeypatch):
    class Response:
        status_code = 200
        headers = {'Content-Type': 'image/png'}
        def __enter__(self): return self
        def __exit__(self, *args): pass
        def iter_content(self, size): yield b'<html>provider error</html>'
    monkeypatch.setattr(photos.requests, 'get', lambda *a, **kw: Response())
    assert photos.get_photo(1) is None
    assert not (photo_cache/'1.png').exists()
    photos._refresh_photo.cache_clear()
    monkeypatch.setattr(Response, 'iter_content', lambda *a: iter([b'\x89PNG\r\n\x1a\n' + bytes(1_048_576)]))
    assert photos.get_photo(1) is None
    assert not (photo_cache/'1.png').exists()


def test_stale_photo_survives_provider_failure_and_is_served_with_image_headers(photo_cache, monkeypatch, client):
    import os
    target = photo_cache/'1.png'
    target.write_bytes(b'\x89PNG\r\n\x1a\nprevious-valid-photo')
    os.utime(target, (0, 0))
    def unavailable(*a, **kw): raise requests.Timeout('upstream timeout')
    monkeypatch.setattr(photos.requests, 'get', unavailable)
    response = client.get('/api/players/1/photo')
    assert response.status_code == 200
    assert response.content == target.read_bytes()
    assert response.headers['content-type'] == 'image/png'
    assert response.headers['cache-control'] == 'public, max-age=86400'


def test_archived_photos_use_the_season_start_year_and_separate_team_caches(photo_cache, monkeypatch):
    calls = []
    class Response:
        status_code = 200
        headers = {'Content-Type': 'image/png'}
        def __enter__(self): return self
        def __exit__(self, *args): pass
        def iter_content(self, size): yield b'\x89PNG\r\n\x1a\narchived-photo'
    def get(url, **kwargs):
        calls.append(url)
        return Response()
    monkeypatch.setattr(photos.requests, 'get', get)
    lakers_2025 = photos.get_photo(2544, '2025-26', 1610612747)
    lakers_2024 = photos.get_photo(2544, '2024-25', 1610612747)
    sixers_2026 = photos.get_photo(2544, '2026-27', 1610612755)
    assert len({lakers_2025, lakers_2024, sixers_2026}) == 3
    assert photos.get_photo(2544, '2025-26', 1610612747) == lakers_2025
    assert calls == [f'https://cdn.nba.com/headshots/nba/{team}/{year}/1040x760/2544.png'
                     for team, year in [(1610612747,2025),(1610612747,2024),(1610612755,2026)]]


def test_missing_archive_never_falls_back_to_current_team_photo(photo_cache, monkeypatch):
    latest = photo_cache/'2544.png'
    latest.write_bytes(b'\x89PNG\r\n\x1a\ncurrent-team-photo')
    class Missing:
        status_code = 403
        headers = {'Content-Type':'application/xml'}
        def __enter__(self): return self
        def __exit__(self, *args): pass
    monkeypatch.setattr(photos.requests, 'get', lambda *a, **kw: Missing())
    assert photos.get_photo(2544, '2025-26', 1610612747) is None
    assert photos.get_photo(2544) == latest


def test_archive_route_checks_imported_season_team_membership(photo_cache, monkeypatch, client):
    calls = []
    def get_photo(player_id, season, team_id):
        calls.append((player_id, season, team_id))
        target = photo_cache/'fixture.png'
        target.write_bytes(b'\x89PNG\r\n\x1a\narchive')
        return target
    monkeypatch.setattr('backend.main.get_photo', get_photo)
    response = client.get('/api/players/1/photo/2024-25/1610612738')
    assert response.status_code == 200
    assert response.headers['x-photo-season'] == '2024-25'
    assert response.headers['x-photo-team'] == '1610612738'
    assert calls == [(1,'2024-25',1610612738)]
    assert client.get('/api/players/1/photo/2024-25/1610612755').status_code == 404
    assert client.get('/api/players/1/photo/2025-26/1610612738').status_code == 404
    assert client.get('/api/players/1/photo/invalid/1610612738').status_code == 422
    assert len(calls) == 1
