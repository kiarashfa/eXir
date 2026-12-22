import { test } from 'node:test';
import assert from 'node:assert/strict';

import { licenceFromUrl, licenceName, relevance, send } from './openverse.ts';

test('a deed address names its licence and version', () => {
  assert.equal(licenceFromUrl('https://creativecommons.org/licenses/by-sa/2.0/'), 'CC BY-SA 2.0');
  assert.equal(licenceFromUrl('https://creativecommons.org/licenses/by/4.0/'), 'CC BY 4.0');
  assert.equal(licenceFromUrl('https://creativecommons.org/publicdomain/zero/1.0/'), 'CC0 1.0');
  assert.equal(
    licenceFromUrl('https://creativecommons.org/publicdomain/mark/1.0/'),
    'Public domain',
  );
  // A non-commercial deed keeps its NC, so the whitelist can refuse it.
  assert.equal(licenceFromUrl('https://creativecommons.org/licenses/by-nc/2.0/'), 'CC BY-NC 2.0');
  assert.equal(licenceFromUrl('https://example.org/terms'), null);
});

test('API licence codes read the same way as deed addresses', () => {
  assert.equal(licenceName('by-sa', '2.0'), 'CC BY-SA 2.0');
  assert.equal(licenceName('cc0', '1.0'), 'CC0 1.0');
  assert.equal(licenceName('pdm', '1.0'), 'Public domain');
});

test('a result that names the subject outranks one that shares a word', () => {
  const query = 'peach brandy bottle';
  const named = relevance(query, { title: 'Peach brandy', tags: [] });
  const tagged = relevance(query, { title: 'IMG_2041', tags: ['peach', 'brandy'] });
  const loose = relevance(query, { title: 'Peach frozen yogurt', tags: [] });
  assert.ok(named > loose);
  assert.ok(tagged > loose);
});

test('a 429 is waited out, and a source that stays down throws', async (t) => {
  t.mock.method(console, 'error', () => {});
  const replies = [
    new Response('', { status: 429, headers: { 'retry-after': '1' } }),
    new Response('ok'),
  ];
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => replies.shift() as Response);
  assert.equal((await send('https://example.org/', {})).status, 200);
  assert.equal(fetchMock.mock.callCount(), 2);

  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('network down');
  });
  await assert.rejects(send('https://example.org/', {}), /gave up after 4 attempts: network down/);
});

test('a day long wait is an error at once, not a hang', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('', { status: 429, headers: { 'retry-after': '3600' } }),
  );
  await assert.rejects(send('https://example.org/', {}), /daily allowance/);
});
