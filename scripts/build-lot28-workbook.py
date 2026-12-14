"""Check the archived lot 28 workbook without rebuilding it from newer catalogues."""
import argparse
from hashlib import sha256
from pathlib import Path

ARCHIVE = Path(__file__).resolve().parents[1] / 'docs/lot28/Progression_Relay_Chronicles.xlsx'
DIGEST = 'f3cf656cb90939bc51b19248def14c422937ee7c1867cab29fc22ac4ed31ce3c'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Verify the original archive checksum')
    args = parser.parse_args()
    if sha256(ARCHIVE.read_bytes()).hexdigest() != DIGEST:
        raise SystemExit('Le classeur historique du lot 28 a changé.')
    print('Archive du lot 28 vérifiée · SHA-256', DIGEST)
    if not args.check:
        print('Pour la version courante, lancer python3 scripts/build-production-workbook.py')
