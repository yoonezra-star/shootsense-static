import { calculatePacking, parsePackingNumber, packingKg, packingComparison } from './packing-weight-math.js';

export function comparePackedWeight(input, measurements = {}) {
  const plan = calculatePacking(input); const issues = []; const bags = [];
  for (const [key, bag] of Object.entries(plan.bags)) {
    let measured = null;
    try { measured = parsePackingNumber(measurements[key], 'kg'); }
    catch { issues.push(bag.label + ': 실측값은 0~100 kg, 소수 셋째 자리까지 입력하세요.'); }
    const difference = measured !== null && plan.complete ? measured - bag.known : null;
    bags.push({ key, label: bag.label, planned: bag.known, measured, difference, limit: bag.limit });
  }
  const complete = bags.every(bag => bag.measured !== null);
  const measured = complete ? bags.reduce((sum, bag) => sum + bag.measured, 0) : null;
  return { bags, measured, planned: plan.known, difference: complete && plan.complete ? measured - plan.known : null, limit: plan.limit, planComplete: plan.complete, issues };
}
export function packedDifference(difference) {
  if (difference === null) return '비교 보류 · 목록 입력을 먼저 확인하세요.';
  if (difference === 0) return '입력한 수치상 목록 합계와 같습니다.';
  return '목록 합계보다 ' + packingKg(Math.abs(difference)) + (difference > 0 ? ' 무거움' : ' 가벼움');
}
export function packedWeightReport(input, measurements, confirmed) {
  const lines = ['포장 후 실측 기록 (사용자 직접 입력)'];
  if (!confirmed) return [...lines, '비교 보류 · 현재 포장을 다시 계량한 뒤 실측 비교를 실행하세요.', `가방 A 기록: ${measurements.a || '미입력'} kg`, ...(input.useB ? [`가방 B 기록: ${measurements.b || '미입력'} kg`] : []), ''].join('\n');
  const result = comparePackedWeight(input, measurements);
  for (const bag of result.bags) lines.push(bag.label + ': ' + (bag.measured === null ? '실측 미확인' : `${packingKg(bag.measured)} · ${packedDifference(bag.difference)} · ${packingComparison(bag.measured, bag.limit, true)}`));
  lines.push('합산: ' + (result.measured === null ? '실측 미확인 · 합산 비교 보류' : `${packingKg(result.measured)} · ${packedDifference(result.difference)} · ${packingComparison(result.measured, result.limit, true)}`), ...result.issues, '차이는 누락을 확정하지 않습니다. 물품·수량·가방 자체 무게·계량 조건을 재확인하세요. 측정 오차와 실제 수하물 허용 여부는 판정하지 않습니다.', '');
  return lines.join('\n');
}
