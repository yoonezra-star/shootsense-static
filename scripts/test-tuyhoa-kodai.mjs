import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { load } from 'cheerio';
import { TUYHOA_KODAI_GUIDES, TUYHOA_KODAI_MODIFIED, TUYHOA_SLUG, KODAI_SLUG } from './tuyhoa-kodai-content.mjs';
import { SAFI_MLEIHA_GUIDES, SAFI_MLEIHA_MODIFIED } from './safi-mleiha-content.mjs';
import { ASIA_DECISION_MODIFIED } from './tuyhoa-kodai-decisions-content.mjs';
import { SM_DECISION_MODIFIED } from './safi-mleiha-decisions-content.mjs';
import { sourceFollowupReviewDate } from './finalize-regional-source-followup.mjs';

for (const guide of TUYHOA_KODAI_GUIDES) {
  test(`${guide.slug}: four distinct sections, aligned title, source limits and private download`, async () => {
    const $ = load(await fs.readFile(`${guide.slug}/index.html`, 'utf8'));
    assert.equal($('h1').length, 1);
    assert.equal($('h1').text(), guide.title);
    assert.equal($('meta[property="og:title"]').attr('content'), guide.title);
    assert.equal($('.ss-post.ss-regional-guide').length, 1);
    assert.equal($('link#ss-regional-style').length, 1);
    assert.equal($('.ss-post-summary p').text(), guide.summary);
    const ids = $('.ss-post-body h2').toArray().map(node => $(node).attr('id'));
    assert.equal(ids.length, 4);
    assert.equal(new Set(ids).size, 4);
    assert.ok(ids.every(Boolean));
    assert.equal($('.ss-toc').length, 1);
    assert.deepEqual($('.ss-toc a').toArray().map(node => $(node).attr('href')), ids.map(id => `#${id}`));
    assert.ok($('.ss-toc a').toArray().every(node => !/^\d+\./.test($(node).text())));
    const downloads = $('.ss-post-body a[download]');
    assert.equal(downloads.length, 1);
    const worksheet = await fs.readFile(`.${downloads.attr('href')}`, 'utf8');
    assert.ok(worksheet.includes(`https://shootsense.com/${guide.slug}/`));
    assert.ok(worksheet.includes('자료 검토: ' + sourceFollowupReviewDate(guide.slug, $('meta[property="article:modified_time"]').attr('content')).slice(0, 10)));
    assert.match(worksheet, /비공개/);
    assert.ok(!worksheet.includes('\ufffd'));
    const allowed = new Set(['daklak.gov.vn', 'vietnam.travel', 'giavere.dsvn.vn', 'giotaugiave.dsvn.vn', 'dsvn.vn', 'www.vietnamairlines.com', 'nchmf.gov.vn', 'dindigul.nic.in', 'www.iiap.res.in', 'kso.iiap.res.in', 'tnepass.tn.gov.in', 'cdn.s3waas.gov.in', 'www.stationeryprinting.tn.gov.in']);
    const external = $('.ss-post-body a[href^="https:"]').toArray().map(node => new URL($(node).attr('href')));
    assert.ok(external.length >= 4);
    assert.ok(external.every(url => allowed.has(url.hostname)));
    assert.equal($('meta[property="article:modified_time"]').attr('content'), sourceFollowupReviewDate(guide.slug, ASIA_DECISION_MODIFIED));
    const schema = JSON.parse($('script.rank-math-schema').text());
    for (const node of schema['@graph'].filter(node => ['WebPage', 'BlogPosting'].includes(node['@type']))) {
      assert.equal(node.dateModified, sourceFollowupReviewDate(guide.slug, ASIA_DECISION_MODIFIED));
      assert.equal(node.description, guide.summary);
      assert.equal(node.name, guide.title);
      assert.ok(Date.parse(node.datePublished) < Date.parse(TUYHOA_KODAI_MODIFIED));
    }
    const breadcrumb = schema['@graph'].find(node => node['@type'] === 'BreadcrumbList').itemListElement.at(-1);
    assert.equal(breadcrumb.item?.name || breadcrumb.name, guide.title);
  });
}

test('Tuy Hoa distinguishes province labels, arrival facilities and a hypothetical stay', async () => {
  const $ = load(await fs.readFile(`${TUYHOA_SLUG}/index.html`, 'utf8'));
  const text = $('.ss-post-body').text();
  assert.match(text, /현재 제목을 Phu Yen으로 표시/);
  assert.match(text, /이전 글의 ‘현재 제목이 Dak Lak’이라는 문장은 이번에 바로잡았습니다/);
  assert.match(text, /내륙 닥락의 기온 하나를 해안 바람·파도 상태로 바꾸지 않습니다/);
  assert.match($('#tuyhoa-two-night-case').closest('p').text(), /편집 가정/);
  assert.match(text, /편도, 현장에서 기다리는 차량/);
  assert.match(text, /현재 차량비·입장료·소요시간은 조사하지 않았으므로/);
});

test('Kodaikanal exposes old-source conflict and does not equate application with approval', async () => {
  const $ = load(await fs.readFile(`${KODAI_SLUG}/index.html`, 'utf8'));
  const text = $('.ss-post-body').text();
  assert.match(text, /2018-07-03/);
  assert.match(text, /갱신 표시는 2024-11-20/);
  assert.match(text, /연결 Google 양식의 본문을 열지 못했습니다/);
  assert.match(text, /e-pass 포털은 이번 조회에서 본문을 확보하지 못했습니다/);
  assert.match(text, /적어도 15일 전/);
  assert.match(text, /Rs. 50/);
  assert.match(text, /최대 90분/);
  assert.match(text, /현재 쿼터·면제·요금·발급을 제시하지 않으며/);
  assert.equal($('.ss-place-route>li').length, 4);
  assert.match($('#kodai-late-arrival-case').text(), /비공개 보관용/);
  assert.ok(!text.includes('입장 보장'));
});

test('main and both region lists use revised titles without stale link labels', async () => {
  const home = load(await fs.readFile('index.html', 'utf8'));
  assert.equal(home('#tuyhoa-kodai-update').length, 1);
  assert.ok(home('.ss-home-updates').children().first().find('time').attr('datetime') >= '2026-10-16');
  for (const [guide, category] of [[TUYHOA_KODAI_GUIDES[0], 'southeast-asia-travel'], [TUYHOA_KODAI_GUIDES[1], 'asia-travel']]) {
    assert.equal(home(`.ss-region-list a[href="/${guide.slug}/"]`).closest('li').find('span').last().text(), guide.homeTeaser);
    const html = await fs.readFile(`${category}/index.html`, 'utf8');
    assert.ok(html.includes(guide.title));
    assert.ok(!html.includes(guide.previousTitle));
  }
});

test('image-backed related links and previous-next navigation retain images but use current labels', async () => {
  for (const file of ['honja-lushan-yeohaeng/index.html', '관광객이-적어-현지의-속도를-느낀-아르타/index.html', '심심함이-여행의-일부가-된-반퐁에서의-며칠/index.html', '여행의-목적이-보기가-아니었을-때-선택한-마쓰다이/index.html']) {
    const html = await fs.readFile(file, 'utf8');
    const $ = load(html);
    const imageLinks = $('a[href]').toArray().filter(node => $(node).find('img').length && TUYHOA_KODAI_GUIDES.some(guide => $(node).attr('href').includes(guide.slug)));
    assert.equal(imageLinks.length, 1, file);
    const anchor = $(imageLinks[0]);
    const target = TUYHOA_KODAI_GUIDES.find(guide => anchor.attr('href').includes(guide.slug));
    assert.equal(anchor.find('.ti').text(), target.title);
    assert.equal(anchor.find('img').length, 1);
    for (const guide of TUYHOA_KODAI_GUIDES) assert.ok(!html.includes(guide.previousTitle), file);
  }
});

test('sitemaps change this batch while the previous batch retains its review date', async () => {
  const xml = load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(new Set(xml('url loc').toArray().map(node => xml(node).text())).size, xml('url').length);
  for (const guide of TUYHOA_KODAI_GUIDES) {
    const item = xml('url').filter((_, node) => xml(node).find('loc').text() === `https://shootsense.com/${guide.slug}/`);
    assert.equal(item.length, 1);
    assert.equal(item.find('lastmod').text(), sourceFollowupReviewDate(guide.slug, ASIA_DECISION_MODIFIED));
  }
  for (const guide of SAFI_MLEIHA_GUIDES) {
    const $ = load(await fs.readFile(`${guide.slug}/index.html`, 'utf8'));
    assert.equal($('meta[property="article:modified_time"]').attr('content'), sourceFollowupReviewDate(guide.slug, SM_DECISION_MODIFIED));
  }
  const home = load(await fs.readFile('index.html', 'utf8'));
  assert.ok(Date.parse(home('meta[property="og:updated_time"]').attr('content')) >= Date.parse(TUYHOA_KODAI_MODIFIED));
});

test('Tuy Hoa correction identifies fare classes and preserves direction restrictions', async () => {
  for (const file of ['index.html', `${TUYHOA_SLUG}/index.html`]) {
    const $ = load(await fs.readFile(file, 'utf8'));
    const text = file === 'index.html' ? $('#ss-condition-updates').text() : $('.ss-post-body').text();
    assert.match(text, /일반석 666,000동, 비즈니스석 1,868,000동/);
    assert.match(text, /1월 29일~2월 6일/);
    assert.match(text, /2월 12~21일/);
    assert.match(text, /잔여 좌석·최종 결제액·공항 픽업은 미확인/);
  }
});
