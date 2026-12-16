import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { load } from 'cheerio';
import { DESTINATION_IDS, DESTINATION_ROUTE, COMPARE_CRITERIA, normalizeDestinationSelection, readDestinationSelection, destinationSelectionUrl, destinationComparisonText } from '../assets/destination-compare-model.js';
import { DESTINATIONS, DESTINATION_PUBLISHED, DESTINATION_MODIFIED } from './destination-compare-content.mjs';
import { buildDestinationCompare } from './build-destination-compare.mjs';
import { readHubEntries } from './build-guide-hub.mjs';
const read = async file => load(await fs.readFile(file, 'utf8'));
const records = async () => JSON.parse((await read('tools/destination-compare/index.html'))('#destination-data').text());

test('only three known destination IDs survive malformed, duplicated or reordered selections', () => {
  assert.deepEqual(normalizeDestinationSelection(['arta', 'civita', 'civita', '<img>', '__proto__']), ['civita', 'arta']);
  assert.deepEqual(normalizeDestinationSelection('civita'), []);
  assert.deepEqual(readDestinationSelection('?places=arta,civita,arta,unknown&name=private'), ['civita', 'arta']);
  assert.deepEqual(readDestinationSelection('?places=%3Cscript%3E'), []);
  assert.deepEqual(readDestinationSelection('?places=' + 'x'.repeat(129) + ',arta'), []);
});
test('share links contain only public IDs and round-trip without unrelated URL data', () => {
  for (const ids of [[], ['civita', 'arta'], DESTINATION_IDS]) {
    const url = destinationSelectionUrl(ids); assert.equal(url.origin, 'https://shootsense.com');
    assert.equal(url.pathname, DESTINATION_ROUTE); assert.deepEqual(readDestinationSelection(url.search), ids);
    assert.ok([...url.searchParams.keys()].every(key => key === 'places'));
  }
});
test('exports include exactly selected places, four criteria, original review dates and evidence links', async () => {
  const data = await records(); const text = destinationComparisonText(data, ['arta', 'civita']);
  assert.ok(text.includes('치비타:')); assert.ok(text.includes('아르타:')); assert.ok(!text.includes('투이호아:'));
  for (const criterion of COMPARE_CRITERIA) assert.ok(text.includes(criterion));
  for (const id of ['arta', 'civita']) assert.ok(text.includes(data.find(record => record.id === id).reviewedAt.slice(0, 10)));
  assert.match(text, /추천 순위가 아닙니다/);
  assert.throws(() => destinationComparisonText(data, ['arta']), /2개 이상/);
  assert.throws(() => destinationComparisonText([], DESTINATION_IDS));
});
test('new page identity, disabled fallback and public structured data are consistent', async () => {
  const p = await read('tools/destination-compare/index.html');
  assert.equal(p('h1').length, 1); assert.equal(p('h1').text(), '여행지 준비 조건 비교');
  assert.equal(p('link[rel=canonical]').attr('href'), 'https://shootsense.com' + DESTINATION_ROUTE);
  assert.equal(p('meta[name=robots]').attr('content'), 'index, follow');
  assert.equal(p('#destination-controls[disabled] input[data-destination]').length, 3);
  assert.equal(p('#destination-download[disabled],#destination-copy[disabled],#destination-print[disabled]').length, 3);
  assert.equal(p('#destination-table-wrap[hidden]').length, 1); assert.equal(p('.ss-destination-choices details').length, 3);
  assert.match(p('noscript').text(), /선택 정보는 제출되지 않습니다/);
  const graph = JSON.parse(p('script.rank-math-schema').text())['@graph'];
  assert.equal(graph[0].datePublished, DESTINATION_PUBLISHED); assert.equal(graph[0].dateModified, DESTINATION_MODIFIED); assert.equal(graph[1]['@type'], 'WebApplication');
  assert.equal(p('script[src*="googlesyndication"],ins.adsbygoogle').length, 0);
});
test('every comparison statement has an existing source fragment and uses the article review timestamp', async () => {
  const data = await records(); assert.deepEqual(data.map(record => record.id), DESTINATION_IDS);
  for (const record of data) {
    const p = await read(record.slug + '/index.html');
    assert.equal(record.reviewedAt, p('meta[property="article:modified_time"]').attr('content'));
    assert.notEqual(record.reviewedAt, DESTINATION_PUBLISHED);
    for (const c of record.criteria) assert.equal(p('[id]').filter((_, node) => p(node).attr('id') === c.anchor).length, 1);
    assert.equal(p('#ss-' + record.id + '-source-review').length, 1);
    assert.equal(record.officialUrl, p('#ss-' + record.id + '-source-review a').first().attr('href'));
    assert.equal(record.criteria.length, COMPARE_CRITERIA.length);
    assert.ok(record.scope.includes('미확인'));
  }
});
test('three local location photographs retain dates, attribution and derivative license', async () => {
  const p = await read('tools/destination-compare/index.html'); const data = await records();
  assert.equal(p('.ss-destination-photo').length, 3);
  for (const record of data) {
    const image = p('.ss-destination-choices article').filter((_, node) => p(node).find('input').attr('value') === record.id).find('.ss-destination-photo');
    assert.ok(Number(image.attr('width')) > 0 && Number(image.attr('height')) > 0); assert.ok(image.attr('srcset'));
    await fs.access(image.attr('src').slice(1));
    const credit = p('#destination-photo-' + record.id);
    assert.ok(credit.text().includes(record.photo.author)); assert.ok(credit.text().includes(record.photo.year));
    assert.equal(credit.find('a').first().attr('href'), record.photo.sourcePage);
    assert.equal(credit.find('a').last().attr('href'), record.photo.licenseUrl);
    if (record.photo.license === 'CC BY-SA 4.0') assert.match(credit.text(), /같은 라이선스/);
  }
  assert.equal(p('section.ss-destination-credits').length, 1); assert.match(p('.ss-destination-credits').text(), /직접 촬영·방문 기록이 아닌/);
});
test('home and directory expose the comparison and privacy covers public IDs in addresses', async () => {
  const p = await read('index.html');
  const href = p('.ss-home-featured-head a').attr('href'); assert.ok(href.startsWith(DESTINATION_ROUTE));
  assert.deepEqual(readDestinationSelection(new URL(href, 'https://shootsense.com').search), DESTINATION_IDS);
  assert.equal((await readHubEntries()).filter(entry => entry.href === DESTINATION_ROUTE).length, 1);
  const privacy = (await read('privacy-policy/index.html'))('#destination-compare-privacy').text();
  assert.match(privacy, /페이지 주소의 places/); assert.match(privacy, /호스팅 접속·성능 분석/);
  const source = await fs.readFile('assets/destination-compare.js', 'utf8');
  assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|\.innerHTML\s*=/);
});
test('builder repeats byte-identically and never modifies source articles', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'shootsense-destination-'));
  const files = ['contact/index.html', 'assets/home-photos/credits.json', 'assets/destination-compare.js', 'assets/destination-compare-model.js', 'assets/destination-compare.css', ...DESTINATIONS.map(record => record.slug + '/index.html')];
  try {
    for (const file of files) { await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true }); await fs.copyFile(file, path.join(root, file)); }
    const prior = await Promise.all(files.map(file => fs.readFile(path.join(root, file))));
    await buildDestinationCompare(root); const first = await fs.readFile(path.join(root, 'tools/destination-compare/index.html'));
    await buildDestinationCompare(root); assert.deepEqual(await fs.readFile(path.join(root, 'tools/destination-compare/index.html')), first);
    for (const [i, file] of files.entries()) assert.deepEqual(await fs.readFile(path.join(root, file)), prior[i]);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
