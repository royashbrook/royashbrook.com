import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { apps, links } from '../lra/worker.js';
import { games } from '../src/data/games.js';

const go = (path) => worker.fetch(new Request(`https://lra.sh${path}`));

test('every listed game has a short link to its play url', () => {
  assert.equal(Object.keys(links).length, games.length + Object.keys(apps).length);
  for (const g of games) assert.ok(Object.values(links).includes(g.play), g.name);
});

test('an app that is not a game has a short link too', async () => {
  const r = await go('/vamp');
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('location'), 'https://vamp.royashbrook.com/');
});

test('dash is the short name for cube dash', async () => {
  const r = await go('/dash');
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('location'), 'https://clonedash.royashbrook.com/');
});

test('a game slug is a 301 to the game', async () => {
  const r = await go('/zap');
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('location'), 'https://zap.royashbrook.com/');
});

test('the newer games are on the list, each with its repo', () => {
  for (const slug of ['jailbirds', 'lanternkeep', 'td', 'clonedash', 'littlesquares']) {
    const g = games.find((x) => x.play === `https://${slug}.royashbrook.com`);
    assert.ok(g, slug);
    assert.equal(g.repo, `https://github.com/royashbrook/${slug}`);
    assert.deepEqual(Object.keys(g), ['name', 'desc', 'play', 'repo']);
  }
});

test('a game is not repeated in apps', () => {
  const slugs = games.map((g) => new URL(g.play).hostname.split('.')[0]);
  for (const s of Object.keys(apps)) assert.ok(!slugs.includes(s), s);
});

test('the newer games and dash each resolve', async () => {
  const want = {
    td: 'td',
    clonedash: 'clonedash',
    dash: 'clonedash',
    jailbirds: 'jailbirds',
    lanternkeep: 'lanternkeep',
    littlesquares: 'littlesquares',
  };
  for (const [slug, host] of Object.entries(want)) {
    const r = await go(`/${slug}`);
    assert.equal(r.status, 301, slug);
    assert.equal(r.headers.get('location'), `https://${host}.royashbrook.com/`, slug);
  }
});

test('a slug ignores case and a trailing slash', async () => {
  assert.equal((await go('/Zap/')).headers.get('location'), 'https://zap.royashbrook.com/');
});

test('the root lists every link and its target', async () => {
  const r = await go('/');
  assert.equal(r.status, 200);
  const html = await r.text();
  for (const [s, to] of Object.entries(links)) {
    assert.ok(html.includes(`href="/${s}"`), s);
    assert.ok(html.includes(`href="${to}"`), to);
  }
});

test('an unknown path gets the list with a 404', async () => {
  const r = await go('/nope');
  assert.equal(r.status, 404);
  assert.ok((await r.text()).includes('href="/zap"'));
});
