import { COMPARE_CRITERIA, normalizeDestinationSelection, readDestinationSelection, destinationSelectionUrl, destinationComparisonText } from './destination-compare-model.js';
const form = document.getElementById('destination-form');
if (form) {
  const records = JSON.parse(document.getElementById('destination-data').textContent);
  const controls = [...form.querySelectorAll('input[data-destination]')];
  const byId = id => document.getElementById('destination-' + id);
  let renderRevision = 0;
  function sourceLink(href, label) {
    const a = document.createElement('a'); a.href = href; a.textContent = label; a.target = '_blank'; a.rel = 'noopener'; a.title = '새 탭에서 원문 근거 열기';
    a.setAttribute('data-tool-navigation', 'new-tab'); a.setAttribute('aria-description', '새 탭에서 열립니다. 현재 비교 선택은 이 탭에 유지됩니다.'); return a;
  }
  const selected = () => normalizeDestinationSelection(controls.filter(input => input.checked).map(input => input.value));
  function fillFromUrl() { const ids = readDestinationSelection(location.search); controls.forEach(input => { input.checked = ids.includes(input.value); }); }
  function render(updateUrl = false) {
    renderRevision++;
    const ids = selected(); const places = ids.map(id => records.find(record => record.id === id));
    byId('status').textContent = ids.length < 2 ? `${ids.length}개 선택 · 비교할 여행지를 2개 이상 선택하세요.` : `${ids.length}개 선택 · ${places.map(place => place.name).join(' · ')} 준비 조건 비교`;
    const enough = ids.length >= 2;
    byId('table-wrap').hidden = !enough;
    for (const id of ['download', 'copy', 'print']) byId(id).disabled = !enough;
    byId('head').replaceChildren(); byId('body').replaceChildren();
    if (enough) {
      const tr = document.createElement('tr');
      for (const name of ['비교 기준', ...places.map(place => place.name)]) { const th = document.createElement('th'); th.scope = 'col'; th.textContent = name; tr.append(th); }
      byId('head').append(tr);
      for (const [index, criterion] of COMPARE_CRITERIA.entries()) {
        const row = document.createElement('tr'); const label = document.createElement('th'); label.scope = 'row'; label.textContent = criterion; row.append(label);
        for (const place of places) {
          const td = document.createElement('td'); const p = document.createElement('p'); p.textContent = place.criteria[index].text;
          const a = sourceLink(place.articleUrl + '#' + place.criteria[index].anchor, place.name + ' 원문 근거');
          td.append(p, a); row.append(td);
        }
        byId('body').append(row);
      }
      const row = document.createElement('tr'); const label = document.createElement('th'); label.scope = 'row'; label.textContent = '자료의 범위'; row.append(label);
      for (const place of places) {
        const td = document.createElement('td'); const date = document.createElement('p'); date.textContent = '원문 자료 검토 ' + place.reviewedAt.slice(0, 10);
        const scope = document.createElement('p'); scope.textContent = place.scope; const a = sourceLink(place.articleUrl + '#ss-' + place.id + '-source-review', '출처와 확인 상태'); td.append(date, scope, a); row.append(td);
      }
      byId('body').append(row);
    }
    if (updateUrl) { const url = destinationSelectionUrl(ids); history.replaceState(null, '', url.pathname + url.search); }
    byId('copy-fallback').hidden = true; byId('message').textContent = '';
  }
  form.addEventListener('submit', event => { event.preventDefault(); render(true); });
  form.addEventListener('change', () => render(true));
  form.addEventListener('reset', event => { event.preventDefault(); controls.forEach(input => { input.checked = false; }); render(true); controls[0].focus(); });
  window.addEventListener('popstate', () => { fillFromUrl(); render(); });
  byId('download').addEventListener('click', () => {
    const blob = new Blob([destinationComparisonText(records, selected())], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'destination-preparation.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); byId('message').textContent = '선택한 여행지의 비교 조건과 근거를 준비표에 담았습니다.';
  });
  byId('copy').addEventListener('click', async () => {
    const revision = renderRevision;
    const url = destinationSelectionUrl(selected()).href;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(url); if (revision === renderRevision) byId('message').textContent = '비교 주소를 복사했습니다.';
    } catch {
      if (revision !== renderRevision) return;
      byId('copy-value').value = url; byId('copy-fallback').hidden = false; byId('copy-value').focus(); byId('copy-value').select(); byId('message').textContent = '자동 복사를 사용할 수 없습니다. 선택된 비교 주소를 복사하세요.';
    }
  });
  byId('print').addEventListener('click', () => window.print());
  byId('controls').disabled = false; fillFromUrl(); render();
}
