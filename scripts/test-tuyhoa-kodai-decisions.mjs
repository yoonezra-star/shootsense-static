import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { load } from 'cheerio';
import { ASIA_DECISIONS, finalizeTuyhoaKodaiDecisions } from './finalize-tuyhoa-kodai-decisions.mjs';
import { ASIA_DECISION_MODIFIED } from './tuyhoa-kodai-decisions-content.mjs';
import { REGIONAL_DECISIONS } from './finalize-regional-decisions.mjs';
import { sourceFollowupReviewDate } from './finalize-regional-source-followup.mjs';
const read = async file => load(await fs.readFile(file, 'utf8'));

for (const [i, article] of ASIA_DECISIONS.entries()) {
  test(`${article.id}: outcome-first rewrite preserves publication and complete static decision aids`, async () => {
    const p = await read(article.slug + '/index.html');
    const text = p('.ss-post-body').text().replace(/\s+/g, ' ').trim();
    assert.ok(text.length < [4407, 4426][i] * .8);
    assert.equal(p('.ss-post-body>.ss-place-answer').length, 1);
    assert.equal(p('.ss-place-table').length, article.id === 'kodai' ? 3 : 2);
    assert.equal(p('.ss-place-route>li').length, 4);
    assert.equal(p('.ss-post-body form, .ss-post-body iframe').length, 0);
    assert.equal(p('link#ss-regional-decisions-style').length, 1);
    assert.equal(decodeURI(p('link[rel=canonical]').attr('href')), 'https://shootsense.com/' + article.slug + '/');
    assert.ok(!p('meta[name=robots]').attr('content').includes('noindex'));
    for (const node of JSON.parse(p('script.rank-math-schema').text())['@graph'].filter(n => n.dateModified)) {
      assert.equal(node.dateModified, sourceFollowupReviewDate(article.slug, ASIA_DECISION_MODIFIED));
      assert.equal(node.datePublished, ['2026-03-29T10:04:00+09:00', '2026-03-26T09:51:00+09:00'][i]);
    }
    const sheet = await fs.readFile('assets/' + article.sheet, 'utf8');
    for (const [label, href, status] of article.sources) {
      assert.ok(sheet.includes(label)); assert.ok(sheet.includes(href)); assert.ok(sheet.includes(status));
    }
    assert.match(sheet, /작성 내용을 이 사이트로 제출하지 않습니다/);
    assert.match(p('.ss-post-body a[href="/tools/stay-compare/"]').text(), /원화 입력/);
  });
}

test('current tourism title is corrected without pretending a forecast or admission was verified', async () => {
  const tuy = await read(ASIA_DECISIONS[0].slug + '/index.html');
  const kod = await read(ASIA_DECISIONS[1].slug + '/index.html');
  assert.equal(tuy('.ss-post-body a[href*="vietnam.travel"]').attr('href'), 'https://vietnam.travel/place-to-go/south-central-coast-central-highlands/phu-yen/');
  assert.match(tuy('.ss-post-body').text(), /9~12월 강우 설명은 기후 경향/);
  assert.match(tuy('#ss-tuyhoa-source-review').text(), /이번 원문 조회는 실패/);
  assert.match(kod('#ss-kodai-source-review').text(), /신청 링크는 열지 못했고 제출·승인 시험 없음/);
  assert.match(kod('.ss-post-body').text(), /데이터 열람과 현장 방문권은 다릅니다/);
});

test('home retains this batch choices while the unchanged post keeps its earlier review date', async () => {
  const home = await read('index.html');
  assert.equal(home('#ss-home-regional-decisions').length, 1);
  assert.equal(home('#ss-home-regional-decisions a').length, 8);
  for (const article of ASIA_DECISIONS) assert.equal(home(`#ss-home-${article.id}-decision a`).length, 1);
  const posts = load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(posts('lastmod').toArray().filter(n => posts(n).text() === ASIA_DECISION_MODIFIED).length, 1);
});

test('new finalizer is idempotent including worksheets and does not modify the earlier regional articles', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'shootsense-asia-decisions-'));
  const prior = REGIONAL_DECISIONS.map(article => article.slug + '/index.html');
  const files = [...ASIA_DECISIONS.map(a => a.slug + '/index.html'), 'index.html', 'guides/index.html', 'post-sitemap.xml', 'page-sitemap.xml', 'sitemap_index.xml'];
  try {
    await fs.mkdir(path.join(root, 'assets'));
    for (const file of [...files, ...prior]) {
      await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true });
      await fs.copyFile(file, path.join(root, file));
    }
    const previous = await Promise.all(prior.map(f => fs.readFile(f)));
    await finalizeTuyhoaKodaiDecisions(root);
    const outputs = [...files, ...ASIA_DECISIONS.map(a => 'assets/' + a.sheet)];
    const before = await Promise.all(outputs.map(f => fs.readFile(path.join(root, f))));
    await finalizeTuyhoaKodaiDecisions(root);
    for (const [i, f] of outputs.entries()) assert.deepEqual(await fs.readFile(path.join(root, f)), before[i], f);
    for (const [i, f] of prior.entries()) assert.deepEqual(await fs.readFile(path.join(root, f)), previous[i], f);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
