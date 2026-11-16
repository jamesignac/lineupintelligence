"""Cache official NBA headshots; a missing image never blocks player statistics."""
from functools import lru_cache
import logging
from pathlib import Path
import re
from threading import Lock
import time

import requests

from backend.config import DATA_DIR

RESOLUTION = '1040x760'
# Keep resolutions separate so a fresh small image cannot mask an upgrade.
PHOTO_DIR = DATA_DIR / 'headshots' / RESOLUTION
MAX_BYTES = 1_048_576
MAX_AGE = 30 * 86400
LOCKS = [Lock() for _ in range(32)]
log = logging.getLogger('lineup.photos')


def _fresh(target):
    return target.is_file() and time.time() - target.stat().st_mtime < MAX_AGE


@lru_cache(maxsize=2048)
def _refresh_photo(player_id, directory, source_scope, retry_bucket):
    # Single flight per player, with a ten-minute cooldown after provider failures.
    target = Path(directory) / f'{player_id}.png'
    with LOCKS[player_id % len(LOCKS)]:
        if _fresh(target):
            return target
        try:
            url = f'https://cdn.nba.com/headshots/nba/{source_scope}/{RESOLUTION}/{player_id}.png'
            with requests.get(url, timeout=(5, 10), stream=True, allow_redirects=False) as response:
                if response.status_code != 200 or response.headers.get('Content-Type', '').split(';')[0] != 'image/png':
                    return None
                content = bytearray()
                for chunk in response.iter_content(16384):
                    content.extend(chunk)
                    if len(content) > MAX_BYTES:
                        return None
            if not content.startswith(b'\x89PNG\r\n\x1a\n'):
                return None
            target.parent.mkdir(parents=True, exist_ok=True)
            temporary = target.with_suffix('.tmp')
            temporary.write_bytes(content)
            temporary.replace(target)
            return target
        except (requests.RequestException, OSError) as exc:
            log.info('Headshot unavailable for %s: %s', player_id, type(exc).__name__)
            return None


def get_photo(player_id, season=None, team_id=None):
    if player_id <= 0:
        return None
    directory = PHOTO_DIR
    source_scope = 'latest'
    if season is not None or team_id is not None:
        if not season or not team_id or not re.fullmatch(r'20\d{2}-\d{2}', season):
            raise ValueError('Archived photos require a valid season and team')
        year = int(season[:4])
        if season[-2:] != str(year + 1)[-2:] or team_id <= 0:
            raise ValueError('Invalid archived photo season or team')
        directory = PHOTO_DIR / season / str(team_id)
        source_scope = f'{team_id}/{year}'
    target = directory / f'{player_id}.png'
    if _fresh(target):
        return target
    refreshed = _refresh_photo(player_id, str(directory), source_scope, int(time.time() // 600))
    return refreshed or (target if target.is_file() else None)
