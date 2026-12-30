import fs from 'node:fs/promises';
import path from 'node:path';
import { load } from 'cheerio';
import { buildCard } from './static-site-utils.mjs';
import { readHubEntries, hubContent } from '../build-guide-hub.mjs';

export async function refreshPublishedGuide(root, post) {
  const url = 'https://shootsense.com/' + post.slug + '/';
  async function edit(file, transform, xml = false) {
    const target = path.join(root, file);
    const $ = load(await fs.readFile(target, 'utf8'), xml ? { xml: true } : {});
    await transform($);
    await fs.writeFile(target, (xml ? $.xml() : $.html()).trimEnd() + '\n');
  }
  await edit('post-sitemap.xml', $ => {
    $('url').filter((_, el) => decodeURI($(el).find('loc').text()) === url).remove();
    const item = $('<url><loc/><lastmod/></url>');
    item.find('loc').text(url);
    item.find('lastmod').text(post.modifiedAt);
    $('urlset').append(item);
  }, true);
  const entries = await readHubEntries(root);
  await edit('guides/index.html', $ => {
    const rows = load(hubContent(entries))('[data-guide-row]');
    rows.each((i, el) => rows.eq(i).attr('data-type', entries[i].type));
    $('.ss-directory-list').empty().append(rows);
    $('#guide-result-count').text(entries.length + '개 자료');
    const schema = JSON.parse($('script.rank-math-schema').text());
    const list = schema['@graph'].find(node => node['@type'] === 'ItemList');
    list.numberOfItems = entries.length;
    list.itemListElement = entries.map((entry, i) => ({ '@type':'ListItem', position:i+1, name:entry.title, url:'https://shootsense.com'+entry.href }));
    $('script.rank-math-schema').text(JSON.stringify(schema));
  });
  const directory = post.category;
    await edit(path.join(directory, 'index.html'), $ => {
      const grid = $('main .ss-archive-grid').first();
      if (!grid.length) throw new Error('Missing post grid: ' + directory);
      grid.children().filter((_, el) => $(el).find('a').toArray().some(a => new URL($(a).attr('href'), 'https://shootsense.com/'+directory+'/').href === url)).remove();
      grid.prepend(buildCard(post, directory));

    });
}
