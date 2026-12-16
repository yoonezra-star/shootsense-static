export const PACKING_EXAMPLE = {
  bagA: '1800', bagB: '400', useB: true, limitA: '7', limitB: '3', combined: '8',
  items: [
    { name: '옷 한 벌', grams: '700', quantity: '4', bag: 'a', included: true },
    { name: '세면도구 파우치', grams: '500', quantity: '1', bag: 'a', included: true },
    { name: '카메라', grams: '1100', quantity: '1', bag: 'a', included: true },
    { name: '노트북', grams: '1400', quantity: '1', bag: 'b', included: true },
    { name: '충전기 파우치', grams: '600', quantity: '1', bag: 'b', included: true }
  ]
};
export function parsePackingNumber(value, unit = 'g') {
  const text = String(value ?? '').trim();
  if (!text) return null;
  if (unit === 'kg') {
    if (!/^\d{1,3}(?:\.\d{1,3})?$/.test(text)) throw new Error('kg은 소수 셋째 자리까지 입력하세요.');
    const [whole, fraction = ''] = text.split('.'); const grams = Number(whole) * 1000 + Number(fraction.padEnd(3, '0'));
    if (grams > 100000) throw new Error('한도는 0~100 kg 범위로 입력하세요.');
    return grams;
  }
  if (!/^\d{1,5}$/.test(text)) throw new Error('정수로 입력하세요.');
  const n = Number(text);
  if (unit === 'quantity' ? n < 1 || n > 99 : n > 50000) throw new Error(unit === 'quantity' ? '수량은 1~99개입니다.' : '무게는 0~50000 g 범위입니다.');
  return n;
}
export const packingKg = grams => new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(grams / 1000) + ' kg';
export function hasPackingData(input = {}, measurements = {}) {
  if (input.useB === true || ['bagA', 'bagB', 'limitA', 'limitB', 'combined'].some(key => String(input[key] ?? '').trim() !== '')) return true;
  if (['a', 'b'].some(key => String(measurements[key] ?? '').trim() !== '')) return true;
  return Array.isArray(input.items) && input.items.some(item => String(item.name ?? '').trim() !== '' || String(item.grams ?? '').trim() !== '' || !['', '1'].includes(String(item.quantity ?? '').trim()) || item.bag === 'b' || item.included === false);
}
export function weightStatus(grams, limit, complete) {
  if (limit === null) return 'unknown';
  if (grams > limit) return 'over';
  if (!complete) return 'pending';
  return grams === limit ? 'equal' : 'within';
}
export function calculatePacking(input = {}) {
  const issues = []; const useB = input.useB === true;
  const parse = (value, unit, label, required = false) => {
    try { const n = parsePackingNumber(value, unit); if (n === null && required) issues.push(label + ': 미입력'); return n; }
    catch (e) { issues.push(label + ': ' + e.message); return null; }
  };
  const bags = { a: { label: '가방 A', tare: parse(input.bagA, 'g', '가방 A 자체 무게', true), items: 0, missing: 0, limit: parse(input.limitA, 'kg', '가방 A 한도') } };
  if (useB) bags.b = { label: '가방 B', tare: parse(input.bagB, 'g', '가방 B 자체 무게', true), items: 0, missing: 0, limit: parse(input.limitB, 'kg', '가방 B 한도') };
  const limit = parse(input.combined, 'kg', '합산 한도'); const rows = [];
  if (input.items !== undefined && (!Array.isArray(input.items) || input.items.length > 100)) issues.push('물품 목록은 최대 100행입니다.');
  for (const [i, item] of (Array.isArray(input.items) ? input.items.slice(0, 100) : []).entries()) {
    const name = String(item.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!name && !String(item.grams ?? '').trim() && (!String(item.quantity ?? '').trim() || String(item.quantity) === '1')) continue;
    const row = { name: name || `${i + 1}번 물품`, bag: item.bag, included: item.included === true, grams: null, quantity: null, total: null };
    rows.push(row);
    if (!row.included) {
      try { row.grams = parsePackingNumber(item.grams); row.quantity = parsePackingNumber(item.quantity, 'quantity'); } catch { /* Excluded rows do not affect totals. */ }
      continue;
    }
    const label = `${i + 1}번 ${row.name}`;
    if (!['a', 'b'].includes(row.bag) || !Object.hasOwn(bags, row.bag)) { issues.push(label + ': 사용하지 않는 가방에 배정됨'); continue; }
    const before = issues.length;
    if (!name) issues.push(label + ': 물품명 미입력');
    row.grams = parse(item.grams, 'g', label + ' 무게', true); row.quantity = parse(item.quantity, 'quantity', label + ' 수량', true);
    if (row.grams !== null && row.quantity !== null) { row.total = row.grams * row.quantity; bags[row.bag].items += row.total; }
    if (issues.length !== before) bags[row.bag].missing++;
  }
  for (const bag of Object.values(bags)) {
    bag.known = (bag.tare ?? 0) + bag.items; bag.complete = bag.tare !== null && bag.missing === 0;
    bag.status = weightStatus(bag.known, bag.limit, bag.complete);
  }
  const known = Object.values(bags).reduce((n, b) => n + b.known, 0);
  const complete = issues.length === 0;
  return { bags, rows, known, limit, complete, status: weightStatus(known, limit, complete), issues };
}
export function packingComparison(known, limit, complete) {
  const prefix = complete ? '' : '확인된 무게 기준 · ';
  if (limit === null) return prefix + '한도 미입력 · 비교 보류';
  if (known > limit) return prefix + packingKg(known - limit) + ' 초과';
  if (!complete) return prefix + '입력 미완료 · 여유 판정 보류';
  return known === limit ? '입력한 한도와 같음' : '입력한 한도까지 ' + packingKg(limit - known) + ' 남음';
}
export function packingReport(input, mode = '') {
  const r = calculatePacking(input);
  return ['여행정보엑스퍼트 · 짐 무게 배분표', 'https://shootsense.com/tools/packing-weight/', mode || '직접 입력', r.complete ? '입력한 목록의 무게 합계' : '미완료 · 확인된 무게만 합산', ...Object.values(r.bags).map(b => `${b.label}: ${packingKg(b.known)} / ${packingComparison(b.known, b.limit, b.complete)}`), `합산: ${packingKg(r.known)} / ${packingComparison(r.known, r.limit, r.complete)}`, '', '물품', ...r.rows.map(row => `${row.included ? '담음' : '제외'} | ${row.name} | 가방 ${String(row.bag || '?').toUpperCase()} | ${row.grams ?? '미확인'} g x ${row.quantity ?? '미확인'} | ${row.total === null ? '미계산' : packingKg(row.total)}`), '', '미해결 입력', ...(r.issues.length ? r.issues : ['없음 (규정 확인 완료를 뜻하지 않음)']), '', '가방 자체 무게와 입력한 물품만 계산합니다. 한도는 사용자가 확인해 입력한 가정이며 항공사 허용량이 아닙니다. 크기·개수·반입 구분·운항사·항공권 조건과 누락한 물품은 별도 확인하세요. 가방 사이로 옮겨도 합산 무게는 줄지 않습니다. 출발 전 실제로 포장한 가방을 다시 계량하세요.', '개인용 기록입니다. 자동 저장하거나 사이트로 제출하지 않습니다.'].join('\n') + '\n';
}
