const assert = require('node:assert/strict');
const fs = require('node:fs');
const {join} = require('node:path');
const test = require('node:test');
const {execFileSync} = require('node:child_process');
const root = join(__dirname, '..');
test('the public Atlas home matches Moscow and resolves current card assets', () => {
  execFileSync('python3', [join(root, 'content/sync-root-entry.py'), '--check']);
  const html = fs.readFileSync(join(root, 'docs/index.html'), 'utf8');
  const canonical = 'https://ritafeshchuk-wq.github.io/metro/';
  const base = new URL(html.match(/<base href="([^"]+)"/)[1], canonical);
  assert.equal(base.href, canonical + 'cities/moscow/');
  const ordered = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(x => new URL(x[1], base));
  const facts = ordered.findIndex(x => x.pathname.endsWith('/cities/moscow/landmark-facts.js'));
  const renderer = ordered.findIndex(x => x.pathname.endsWith('/metro/landmarks.js'));
  assert.ok(facts >= 0 && renderer > facts);
  assert.ok(ordered.some(x => x.pathname.endsWith('/metro/atlas.js')), 'legacy city links still work');
});
