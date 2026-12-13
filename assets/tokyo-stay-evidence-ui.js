import { twoNightTax, storageEstimate, EVIDENCE_DATE, EVIDENCE_SOURCES } from './tokyo-stay-evidence.js';

const money = value => value === null ? '미확정' : `${value.toLocaleString('ko-KR')}엔`;
for (const kind of ['tax', 'storage']) {
  const form = document.querySelector(`#evidence-${kind}-form`);
  if (!form) continue;
  const result = document.querySelector(`#evidence-${kind}-result`);
  const error = document.querySelector(`#evidence-${kind}-error`);
  const download = document.querySelector(`#evidence-${kind}-download`);
  const render = () => {
    try {
      const input = Object.fromEntries(new FormData(form));
      const lines = [];
      if (kind === 'tax') {
        const calculation = twoNightTax(input);
        calculation.nights.forEach((night, i) => lines.push(`${i + 1}박째 · ${night.day || '숙박일 미확인'} · 과세 기초 ${money(night.basis)} · 숙박세 ${money(night.tax)}`));
        lines.push(`1인 2박 숙박세 합계: ${money(calculation.total)}`);
        lines.push('입력한 금액이 과세 기초로 확인됐다는 가정의 계산입니다. 객실 대금·소비세·면제 판정·실제 청구액은 계산하지 않습니다. 포함 결제한 숙박세를 다시 더하지 마세요.');
      } else {
        const calculation = storageEstimate(input);
        lines.push(`가방 1개 게시 요금: ${money(calculation.fee)} / 같은 크기 가방 ${calculation.count ?? '미확인'}개 / 당일 보관료 합계: ${money(calculation.total)}`);
        for (const counter of calculation.counters) lines.push(`${counter.name} · ${counter.gate} · ${counter.open}~${counter.close}: ${counter.clock === 'unknown' ? '회수 시각 미확인' : counter.clock === 'outside' ? '입력 시각은 게시 시간 밖이거나 종료 시각에 해당' : '게시 시간 안의 회수 시각'}`);
        lines.push('게시 시간 안이라는 계산은 당일 접수·공간·물품 허용을 확인한 결과가 아닙니다. 맡길 시각·반환 절차와 개찰구 접근, 추가 이동비는 별도로 대조하세요. 다른 크기의 가방은 각 크기별로 계산합니다.');
      }
      result.replaceChildren(...lines.map(text => { const p = document.createElement('p'); p.textContent = text; return p; }));
      result.hidden = false; error.textContent = ''; download.disabled = false;
    } catch (failure) { result.hidden = true; error.textContent = failure.message; download.disabled = true; }
  };
  for (const control of form.elements) control.disabled = false;
  form.addEventListener('submit', event => { event.preventDefault(); render(); });
  form.addEventListener('input', render);
  form.addEventListener('reset', () => { result.hidden = true; download.disabled = true; setTimeout(render, 0); });
  download.addEventListener('click', () => {
    const lines = [`${kind === 'tax' ? '도쿄 1인 2박 숙박세' : '도쿄역 당일 짐 보관'} 개인 계산`, `공식 자료 대조: ${EVIDENCE_DATE}`, ''];
    for (const field of form.elements) if (field.name) lines.push(`${field.closest('label').querySelector('span').textContent}: ${field.value || '미확인'}`);
    lines.push('', result.innerText, '', ...(kind === 'tax' ? [EVIDENCE_SOURCES.tax, EVIDENCE_SOURCES.taxQa, EVIDENCE_SOURCES.reform] : [EVIDENCE_SOURCES.bags]));
    const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `tokyo-${kind}-estimate.txt`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  render();
}
