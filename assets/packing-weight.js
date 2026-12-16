import { calculatePacking, PACKING_EXAMPLE, packingKg, packingComparison, packingReport } from './packing-weight-math.js';
import { MAX_PACKING_FILE_BYTES, parsePackingPlan, serializePackingPlan } from './packing-plan-file.js';
const form = document.getElementById('packing-form');
if (form) {
  const byId = id => document.getElementById('packing-' + id);
  const rows = byId('rows'); let serial = 0; let example = false; let edited = false; let restored = false;
  const fileInput = byId('file'); let pendingPlan = null; let importSequence = 0;
  const controls = { bagA: byId('tare-a'), bagB: byId('tare-b'), useB: byId('use-b'), limitA: byId('limit-a'), limitB: byId('limit-b'), combined: byId('combined') };
  const plus = document.createElement('img'); plus.src = '/assets/icons/plus.svg'; plus.alt = ''; plus.width = 18; plus.height = 18; byId('add').prepend(plus);
  function addItem(item = {}) {
    if (rows.children.length >= 100) { byId('message').textContent = '물품은 최대 100행입니다.'; return; }
    const row = document.createElement('div'); row.className = 'ss-packing-row'; serial++;
    const label = (name, text, input) => { const l = document.createElement('label'); const span = document.createElement('span'); span.textContent = text; l.append(span, input); input.dataset.field = name; input.id = `packing-item-${serial}-${name}`; l.htmlFor = input.id; row.append(l); return input; };
    const input = (type, value, maxLength) => { const el = document.createElement('input'); el.type = type; if (type === 'checkbox') el.checked = value; else { el.value = value; el.maxLength = maxLength; el.autocomplete = 'off'; } return el; };
    label('included', '담음', input('checkbox', item.included ?? true));
    label('name', '물품명', input('text', item.name ?? '', 80));
    for (const [key, text, max] of [['grams', '한 개 무게 (g)', 5], ['quantity', '수량', 2]]) {
      const el = label(key, text, input('text', item[key] ?? (key === 'quantity' ? '1' : ''), max)); el.inputMode = 'numeric';
    }
    const select = document.createElement('select');
    for (const [value, text] of [['a', '가방 A'], ['b', '가방 B']]) { const option = document.createElement('option'); option.value = value; option.textContent = text; select.append(option); }
    select.value = item.bag ?? 'a'; label('bag', '넣을 가방', select);
    const remove = document.createElement('button'); remove.type = 'button'; remove.dataset.remove = 'true'; remove.title = '이 물품 삭제'; remove.setAttribute('aria-label', '물품 행 삭제');
    const icon = document.createElement('img'); icon.src = '/assets/icons/trash.svg'; icon.width = 18; icon.height = 18; icon.alt = ''; remove.append(icon); row.append(remove); rows.append(row);
  }
  function collect() {
    const data = Object.fromEntries(Object.entries(controls).map(([key, el]) => [key, el.type === 'checkbox' ? el.checked : el.value]));
    data.items = [...rows.children].map(row => Object.fromEntries([...row.querySelectorAll('[data-field]')].map(el => [el.dataset.field, el.type === 'checkbox' ? el.checked : el.value])));
    return data;
  }
  function render() {
    const input = collect(); const r = calculatePacking(input);
    controls.bagB.disabled = controls.limitB.disabled = !input.useB;
    rows.querySelectorAll('option[value=b]').forEach(o => { o.disabled = !input.useB; });
    byId('mode').textContent = (restored ? '개인 파일에서 복원 · ' : '') + (example ? (edited ? '가상 예시에서 수정한 입력' : '가상 예시 · 실제 규정·실측치 아님') : '직접 입력 · 자동 저장 안 함');
    byId('status').textContent = `${r.complete ? '입력한 목록' : '미완료 · 확인된 무게'} ${packingKg(r.known)} · ${packingComparison(r.known, r.limit, r.complete)}`;
    const result = byId('results'); result.replaceChildren();
    for (const bag of [...Object.values(r.bags), { label: '합산', known: r.known, limit: r.limit, complete: r.complete, status: r.status, tare: Object.values(r.bags).reduce((n, b) => n + (b.tare ?? 0), 0), items: Object.values(r.bags).reduce((n, b) => n + b.items, 0) }]) {
      const block = document.createElement('div'); block.className = 'ss-packing-weight'; block.dataset.state = bag.status;
      const h = document.createElement('h3'); h.textContent = bag.label;
      const number = document.createElement('p'); number.className = 'ss-packing-number'; number.textContent = packingKg(bag.known) + (bag.complete ? '' : ' + 미확인');
      const text = document.createElement('p'); text.textContent = packingComparison(bag.known, bag.limit, bag.complete);
      const bar = document.createElement('div'); bar.className = 'ss-packing-bar'; bar.setAttribute('aria-hidden', 'true');
      const scale = Math.max(bag.known, bag.limit ?? 0, 1);
      for (const [cls, weight] of [['tare', bag.tare ?? 0], ['contents', bag.items]]) { const segment = document.createElement('span'); segment.className = cls; segment.style.width = (weight / scale * 100) + '%'; bar.append(segment); }
      const limit = document.createElement('p'); limit.className = 'ss-packing-note'; limit.textContent = '입력한 한도: ' + (bag.limit === null ? '미확인' : packingKg(bag.limit));
      block.append(h, number, bar, text, limit); result.append(block);
    }
    byId('issues').replaceChildren();
    for (const message of r.issues) { const li = document.createElement('li'); li.textContent = message; byId('issues').append(li); }
    byId('review-count').textContent = `담은 물품 ${r.rows.filter(row => row.included).length}행 · 제외 ${r.rows.filter(row => !row.included).length}행 · 입력 문제 ${r.issues.length}건`;
    const limits = [...Object.values(r.bags).map(bag => bag.limit), r.limit];
    byId('limit-count').textContent = `한도 입력 ${limits.filter(limit => limit !== null).length}/${limits.length} · 미입력 한도는 비교하지 않습니다.`;
    byId('add').disabled = rows.children.length >= 100;
  }
  function fill(data) {
    for (const [key, el] of Object.entries(controls)) { if (el.type === 'checkbox') el.checked = data[key] === true; else el.value = data[key] ?? ''; }
    rows.replaceChildren(); for (const item of data.items || [{}]) addItem(item); render(); byId('message').textContent = '';
  }
  form.addEventListener('submit', event => { event.preventDefault(); render(); byId('status').scrollIntoView({ block: 'nearest' }); });
  function discardImport() {
    pendingPlan = null; importSequence++; byId('import-review').hidden = true; fileInput.value = '';
  }
  function changed() {
    const staged = pendingPlan !== null;
    discardImport(); if (example) edited = true; byId('message').textContent = ''; byId('file-error').textContent = '';
    byId('file-message').textContent = staged ? '현재 입력이 바뀌어 파일 미리보기를 취소했습니다.' : ''; render();
  }
  form.addEventListener('input', event => { if (event.target !== fileInput) changed(); });
  form.addEventListener('change', event => { if (event.target !== fileInput) render(); });
  byId('add').addEventListener('click', () => { addItem(); changed(); rows.lastElementChild.querySelector('[data-field=name]').focus(); });
  rows.addEventListener('click', event => { const button = event.target.closest('[data-remove]'); if (!button) return; const row = button.parentElement; const next = row.nextElementSibling || row.previousElementSibling; row.remove(); changed(); (next?.querySelector('[data-field=name]') || byId('add')).focus(); });
  byId('example').addEventListener('click', () => { discardImport(); example = true; edited = false; restored = false; fill(PACKING_EXAMPLE); byId('file-message').textContent = ''; byId('file-error').textContent = ''; });
  byId('clear').addEventListener('click', () => { discardImport(); example = false; edited = false; restored = false; fill({}); byId('file-message').textContent = ''; byId('file-error').textContent = ''; controls.bagA.focus(); });
  byId('download').addEventListener('click', () => {
    const blob = new Blob([packingReport(collect(), example ? (edited ? '가상 예시에서 수정한 입력' : '가상 예시') : '직접 입력')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'packing-weight.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); byId('message').textContent = '현재 입력과 미확인 조건을 준비표에 담았습니다.';
  });
  byId('print').addEventListener('click', () => window.print());
  byId('save').addEventListener('click', () => {
    try {
      const provenance = example ? (edited ? 'example-edited' : 'example') : 'manual';
      const blob = new Blob([serializePackingPlan(collect(), provenance)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'shootsense-packing-plan.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      byId('file-error').textContent = ''; byId('file-message').textContent = '개인 준비 파일을 생성했습니다. 미입력·제외 항목도 포함됩니다. 자동 저장은 하지 않습니다.';
    } catch (error) { byId('file-error').textContent = error.message; }
  });
  byId('load').addEventListener('click', () => { discardImport(); byId('file-error').textContent = ''; byId('file-message').textContent = ''; fileInput.click(); });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0]; if (!file) return;
    discardImport(); const sequence = importSequence;
    byId('file-error').textContent = ''; byId('file-message').textContent = '개인 파일을 확인하고 있습니다.';
    try {
      if (file.size > MAX_PACKING_FILE_BYTES) throw new Error('개인 준비 파일은 64KB 이하여야 합니다.');
      const plan = parsePackingPlan(await file.text()); if (sequence !== importSequence) return;
      const result = calculatePacking(plan.input); pendingPlan = plan;
      byId('import-summary').textContent = `가방 ${Object.keys(result.bags).length}개 · 물품 ${plan.input.items.length}행 · 확인된 무게 ${packingKg(result.known)} · 입력 문제 ${result.issues.length}건`;
      byId('import-mode').textContent = ({ manual: '직접 입력 기록 · 규정 확인 완료를 뜻하지 않습니다.', example: '가상 예시 · 실제 규정·실측치가 아닙니다.', 'example-edited': '가상 예시에서 수정한 기록 · 실제 규정·실측치로 간주하지 마세요.' })[plan.provenance];
      byId('import-review').hidden = false; byId('file-message').textContent = '파일 미리보기입니다. 현재 입력은 아직 바뀌지 않았습니다.'; byId('apply').focus();
    } catch (error) {
      if (sequence === importSequence) { byId('file-message').textContent = ''; byId('file-error').textContent = error.message + ' 현재 입력은 유지됩니다.'; }
    }
  });
  byId('cancel-import').addEventListener('click', () => { discardImport(); byId('file-message').textContent = '불러오기를 취소했습니다. 현재 입력은 유지됩니다.'; byId('load').focus(); });
  byId('apply').addEventListener('click', () => {
    if (!pendingPlan) return; const plan = pendingPlan; discardImport();
    example = plan.provenance !== 'manual'; edited = plan.provenance === 'example-edited'; restored = true;
    fill(plan.input); byId('file-error').textContent = ''; byId('file-message').textContent = '개인 파일의 입력을 복원했습니다. 무게와 한도는 현재 운항 조건과 다시 확인하세요.'; controls.bagA.focus();
  });
  byId('controls').disabled = false; byId('download').disabled = byId('print').disabled = false; fill({});
}
