"""Generate the shared atlas entry directly from the Moscow city page."""
from pathlib import Path
import argparse

DOCS = Path(__file__).resolve().parents[1] / 'docs'
ROOT_HEAD = '<head><base href="cities/moscow/"><script defer src="../../atlas.js?v=eight1"></script>'

def render():
    moscow = (DOCS / 'cities/moscow/index.html').read_text(encoding='utf-8')
    assert moscow.count('<head>') == 1
    assert moscow.count('<title>Метро Москвы | Интерактивная карта</title>') == 1
    return (moscow.replace('<head>', ROOT_HEAD, 1)
            .replace('<title>Метро Москвы | Интерактивная карта</title>',
                     '<title>Атлас метро · Москва</title>', 1))

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    entry = DOCS / 'index.html'
    result = render()
    if args.check:
        if result != entry.read_text(encoding='utf-8'):
            raise SystemExit('Atlas root is stale; run python content/sync-root-entry.py')
    else:
        entry.write_text(result, encoding='utf-8')

if __name__ == '__main__':
    main()
