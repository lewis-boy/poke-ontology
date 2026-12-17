#!/usr/bin/env python3
"""Save the 151 Gen I normal-form PokéSprite icons for offline/local use.

Usage:
    python scripts/download_sprites.py          # download any missing sprites
    python scripts/download_sprites.py --verify # check all files are present/valid

Images remain © Nintendo/Creatures Inc./GAME FREAK Inc. Source:
https://github.com/msikma/pokesprite
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data' / 'source' / 'pokesprite_gen1_manifest.json'
TARGET = ROOT / 'public' / 'sprites' / 'pokemon'
PNG_SIGNATURE = b'\x89PNG\r\n\x1a\n'

#Checks if sprite already exists, and is the correct file to avoid any broken files
def is_valid_png(path: Path) -> bool:
    if not path.is_file() or path.stat().st_size < 50:
        return False
    with path.open('rb') as handle:
        return handle.read(8) == PNG_SIGNATURE


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--verify', action='store_true', help='Check for every sprite; do not download anything')
    args = parser.parse_args()

    # Load our sprite list and make sure it contains all 151 Gen I Pokemon.
    rows = json.loads(DATA.read_text(encoding='utf-8'))['pokemon']
    if len(rows) != 151 or len({r['number'] for r in rows}) != 151:
        raise ValueError('Sprite manifest is not a complete Gen I set')
    TARGET.mkdir(parents=True, exist_ok=True)

    missing = []
    downloaded = 0
    # Go through each Pokemon and figure out where its sprite belongs.
    # If we already have a valid copy, there's no need to download it again.
    for entry in rows:
        url = entry['spriteUrl']
        filename = url.rsplit('/', 1)[-1]
        dest = TARGET / filename
        if is_valid_png(dest):
            continue
        if args.verify:
            missing.append(f'{entry["number"]:03d} {entry["name"]}: {filename}')
            continue
        # Avoid hammering the raw CDN. Retry short-lived server failures once.
        for attempt in range(2):
            try:
                req = Request(url, headers={'User-Agent': 'DexDeck-sprite-downloader/1.0'})
                with urlopen(req, timeout=15) as response:
                    image = response.read()
                if not image.startswith(PNG_SIGNATURE):
                    raise ValueError(f'Not a PNG at {url}')
                dest.write_bytes(image)
                downloaded += 1
                print(f'[{entry["number"]:03d}/151] {entry["name"]} → {filename}')
                break
            except (HTTPError, URLError, OSError, ValueError) as exc:
                if attempt == 0:
                    time.sleep(0.5)
                else:
                    missing.append(f'{entry["number"]:03d} {entry["name"]}: {exc}')

    # Once we've checked every Pokemon, report any sprites that are still
    # missing or invalid. If something failed, the script exits with an
    # error so we know the collection isn't complete yet.
    if missing:
        print(f'\n{len(missing)} sprite(s) missing or invalid:', file=sys.stderr)
        for line in missing:
            print('  ' + line, file=sys.stderr)
        return 1

    print(f'\nAll 151 Gen I sprite files available. Downloaded {downloaded} new PNGs.')
    print('To use the local files in Vite, set VITE_USE_LOCAL_SPRITES=true in .env')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
