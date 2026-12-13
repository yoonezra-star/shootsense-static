import { compareBangkok, baht, BANGKOK_FARE_SOURCE } from './bangkok-cost.js';
const form = document.querySelector('#bangkok-cost-form');
if (form) {
  const result = document.querySelector('#bangkok-cost-result');
  const error = document.querySelector('#bangkok-cost-error');
  const download = document.querySelector('#bangkok-cost-download');
  const labels = { rail: '공항철도', taxi: '일반 공항 택시', grab: 'Grab' };
  const render = () => {
    try {
      const r = compareBangkok(Object.fromEntries(new FormData(form)));
      const lines = [`성인 ${r.people ?? '미확인'}명 · 전체 일행 편도 지출 · 차량은 1대 가정`];
      for (const option of r.options) lines.push(`${labels[option.id]}: ${baht(option.total)} · ${option.status === 'excluded' ? '비교 대상에서 제외' : option.status === 'checked' ? '본인이 이용 조건을 대조한 후보' : '이용 조건 미확인'}`);
      lines.push(r.comparable ? `입력 조건상 최소 지출 후보: ${r.winners.map(id => labels[id]).join(' · ')}${r.winners.length > 1 ? ' (동률)' : ''}. 가격 계산이며 예약·승차 확정은 아닙니다.` : '비교 결론 보류: 인원, 비용 또는 이용 조건이 남아 있거나 대조된 후보가 2개 미만입니다. 빈칸을 무료로 계산하지 않습니다.');
      lines.push('동일한 파야타이역 권역 목적지까지의 지출인지 대조하세요. 철도 요금은 ANA 게시 1인 45바트 기준이며 여행일 운임·막차·차량·짐·최종 접근은 별도 확인입니다.');
      result.replaceChildren(...lines.map(text => { const p = document.createElement('p'); p.textContent = text; return p; }));
      result.hidden = false; error.textContent = ''; download.disabled = false;
    } catch (e) { result.hidden = true; error.textContent = e.message; download.disabled = true; }
  };
  for (const control of form.elements) control.disabled = false;
  form.addEventListener('submit', e => { e.preventDefault(); render(); });
  form.addEventListener('input', render); form.addEventListener('change', render);
  form.addEventListener('reset', () => { result.hidden = true; download.disabled = true; setTimeout(render, 0); });
  download.addEventListener('click', () => {
    const lines = ['BKK → 파야타이역 권역 비용 비교', '게시값 열람 2026-12-13 · THB · 실시간 운임 조회 아님', ''];
    for (const field of form.elements) if (field.name) lines.push(`${field.closest('label').querySelector('span').textContent}: ${field.tagName === 'SELECT' ? field.selectedOptions[0].textContent : field.value || '미확인'}`);
    lines.push('', result.innerText, '', BANGKOK_FARE_SOURCE, 'https://suvarnabhumi.airportthai.co.th/service/transportation/detail/304');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'bangkok-airport-cost.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  render();
}
