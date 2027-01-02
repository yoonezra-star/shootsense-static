import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { load } from 'cheerio';
import { ARTA_SLUG, CIVITA_SLUG, REGIONAL_GUIDES, REGIONAL_MODIFIED } from './regional-access-content.mjs';
import { REGIONAL_DECISION_MODIFIED } from './regional-decisions-content.mjs';
import { sourceFollowupReviewDate } from './finalize-regional-source-followup.mjs';
import { PREDEPARTURE_GUIDES, PREDEPARTURE_REVIEW_DATES } from './predeparture-content.mjs';

for (const guide of REGIONAL_GUIDES) {
  test(`${guide.slug}: one readable article, one TOC, source links and local worksheet`, async () => {
    const $ = load(await fs.readFile(`${guide.slug}/index.html`, 'utf8'));
    assert.equal($('.ss-post.ss-regional-guide').length, 1);
    assert.equal($('h1').length, 1);
    assert.equal($('.ss-toc').length, 1);
    assert.equal($('link#ss-regional-style[href="/assets/regional-guides.css"]').length, 1);
    const headings = $('.ss-post-body h2').toArray().map(node => $(node).attr('id'));
    assert.ok(headings.every(Boolean));
    assert.equal(new Set(headings).size, headings.length);
    assert.deepEqual($('.ss-toc a').toArray().map(node => $(node).attr('href')), headings.map(id => `#${id}`));
    assert.ok($('.ss-toc a').toArray().every(node => !/^\d+\./.test($(node).text())));
    assert.equal($('.ss-post-summary p').text(), guide.summary);
    assert.equal($('.ss-post-body .ss-faq, .ss-post-body .ss-deepening').length, 0);
    const downloads = [...new Set($('.ss-post-body a[download]').toArray().map(node => $(node).attr('href')))];
    assert.equal(downloads.length, 1);
    const worksheet = await fs.readFile(`.${downloads[0]}`, 'utf8');
    assert.ok(worksheet.includes(`https://shootsense.com/${guide.slug}/`));
    assert.ok(worksheet.includes('자료 검토: ' + sourceFollowupReviewDate(guide.slug, $('meta[property="article:modified_time"]').attr('content')).slice(0, 10)));
    assert.match(worksheet, /비공개/);
    assert.ok(!worksheet.includes('\ufffd'));
    const sources = $('.ss-post-body a[href^="https:"]').toArray().map(node => new URL($(node).attr('href')));
    assert.ok(sources.length >= 3);
    const allowed = ['www.ktelartas.gr', 'ktelioannina.gr', 'efaart.gr', 'archaeologicalmuseums.culture.gov.gr', 'www.comune.bagnoregio.vt.it', 'bagnoregio-api.municipiumapp.it', 'www.italia.it', 'www.casacivitabagnoregio.it', 'cotralspa.it'];
    assert.ok(sources.every(url => allowed.includes(url.hostname)));
    assert.equal($('meta[property="article:modified_time"]').attr('content'), sourceFollowupReviewDate(guide.slug, REGIONAL_DECISION_MODIFIED));
    const schema = JSON.parse($('script.rank-math-schema').text());
    for (const node of schema['@graph'].filter(node => ['WebPage', 'BlogPosting'].includes(node['@type']))) {
      assert.equal(node.dateModified, sourceFollowupReviewDate(guide.slug, REGIONAL_DECISION_MODIFIED));
      assert.equal(node.description, guide.summary);
      assert.ok(Date.parse(node.datePublished) < Date.parse(REGIONAL_MODIFIED));
    }
  });
}

test('Arta does not publish unverified historical departures as a current timetable', async () => {
  const $ = load(await fs.readFile(`${ARTA_SLUG}/index.html`, 'utf8'));
  const body = $('.ss-post-body').text();
  assert.match(body, /예전 글의 요일별 시각을 현행 출발표처럼 재게시하지 않았습니다/);
  assert.doesNotMatch(body, /06:30|20:15/);
  assert.match(body, /연휴 버스[\s\S]*이오아니나→아르타는 14:00·18:45/);
  assert.match(body, /두 도시의 출발 시각 차이를 관광 가능한 시간으로 제시하지 않습니다/);
  assert.equal($('#arta-window-example').length, 1);
});

test('Arta closure notice is separate from seasonal museum information', async () => {
  const $ = load(await fs.readFile(`${ARTA_SLUG}/index.html`, 'utf8'));
  assert.ok($('.ss-post-body a[href="https://efaart.gr/conference-event/parigoritissa_2026_2/"]').length);
  assert.match($('.ss-post-body').text(), /2026-02-02/);
  assert.match($('.ss-post-body').text(), /내부 관람을 확정 코스에서 제외/);
  assert.equal($('.ss-post-body a[href="https://efaart.gr/en/mnimeia_parigoritissa-en/"]').length, 1);
  assert.equal($('.ss-post-body a[href="tel:+302681024636"]').text(), '+30 26810 24636');
  assert.ok(!$('.ss-post-body').text().includes('28610 28692'));
});

test('Civita separates paid entry, accommodation exemption and assisted access', async () => {
  const $ = load(await fs.readFile(`${CIVITA_SLUG}/index.html`, 'utf8'));
  assert.match($('.ss-post-body').text(), /기본 입장료는 5유로/);
  assert.match($('.ss-post-body').text(), /금~일 10:00~16:00/);
  assert.match($('.ss-post-body').text(), /겨울 08:00~19:00 \/ 여름 08:00~20:00/);
  assert.match($('.ss-post-body').text(), /내부 B&B·휴가용 숙소 고객/);
  assert.ok($('.ss-post-body a[href*="disabilita-motoria"]').length);
  assert.ok($('.ss-post-body a[href="https://cotralspa.it/ricerca-orari/"]').length);
  assert.match($('.ss-post-body').text(), /특정 날짜의 왕복편을 확보하지 않았으므로/);
});

test('homepage and sitemap keep both batches and only update the revised regional posts', async () => {
  const $ = load(await fs.readFile('index.html', 'utf8'));
  assert.equal($('#regional-access-update').length, 1);
  assert.equal($('#predeparture-update').length, 1);
  assert.ok(Date.parse($('meta[property="og:updated_time"]').attr('content')) >= Date.parse(REGIONAL_MODIFIED));
  const xml = load(await fs.readFile('post-sitemap.xml', 'utf8'), { xml: true });
  assert.equal(new Set(xml('url loc').toArray().map(node => xml(node).text())).size, xml('url').length);
  for (const guide of REGIONAL_GUIDES) {
    const url = xml('url').filter((_, node) => xml(node).find('loc').text() === `https://shootsense.com/${guide.slug}/`);
    assert.equal(url.length, 1);
    assert.equal(url.find('lastmod').text(), sourceFollowupReviewDate(guide.slug, REGIONAL_DECISION_MODIFIED));
  }
  for (const guide of PREDEPARTURE_GUIDES) {
    const article = load(await fs.readFile(`${guide.slug}/index.html`, 'utf8'));
    assert.equal(article('meta[property="article:modified_time"]').attr('content'), PREDEPARTURE_REVIEW_DATES[guide.slug]);
  }
});
