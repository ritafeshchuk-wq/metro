"""Generate the eight browser manifests from the reviewed landmark fact catalogue."""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    options = parser.parse_args()
    facts = json.loads((ROOT / 'content/landmark-facts.json').read_text())
    for city, values in facts.items():
        dst = ROOT / 'docs/cities' / city / 'landmark-facts.js'
        body = 'window.ATLAS_LANDMARK_FACTS=' + json.dumps(values, ensure_ascii=False, separators=(',', ':')) + ';\n'
        if options.check:
            assert dst.read_text() == body, dst
        else:
            dst.write_text(body)

if __name__ == '__main__':
    main()
