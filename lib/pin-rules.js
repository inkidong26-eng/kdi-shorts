// 쉬운 숫자 막기 (서버·화면 같이 씀)
export function weakPin(pin) {
  if (!/^\d{6}$/.test(pin)) return '숫자 6자리를 눌러 주세요.';
  if (/^(\d)\1{5}$/.test(pin)) return '같은 숫자만 반복하면 안 돼요. 다른 숫자를 섞어 주세요.';
  const d = pin.split('').map(Number);
  const step = d.slice(1).map((x, i) => (x - d[i] + 10) % 10);
  if (step.every((s) => s === 1) || step.every((s) => s === 9)) return '123456처럼 이어지는 숫자는 쉬워요. 다른 숫자로 정해 주세요.';
  if (/^(\d\d)\1\1$/.test(pin) || /^(\d{3})\1$/.test(pin)) return '121212, 123123처럼 반복되는 숫자는 쉬워요. 다른 숫자로 정해 주세요.';
  if (/^(\d)\1(\d)\2(\d)\3$/.test(pin)) return '112233처럼 짝지은 숫자는 쉬워요. 다른 숫자로 정해 주세요.';
  return '';
}
