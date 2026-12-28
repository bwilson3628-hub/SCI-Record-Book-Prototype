// SCI scores are fractions. format: '8' | '16' | '2' (elephant, 1/2 lb) | 'ft' (crocodilians, stored as inches).
const UNIT = { 16: 16, 8: 8, 2: 2, ft: 2 };
const frac = (v, u) => {
  const n = Math.round(Number(v) * u), r = n % u;
  return r ? `${Math.floor(n / u) || ''} ${r}/${u}`.trim() : String(n / u);
};
export function fmt(v, format = '8') {
  if (v === '' || v == null) return '';
  if (format !== 'ft') return frac(v, UNIT[format]);
  const halves = Math.round(Number(v) * 2);
  return `${Math.floor(halves / 24)}' ${frac((halves % 24) / 2, 2)}"`;
}
// Text such as 123 5/8 to a number; null if it is not a valid fraction for this format.
export function parse(v, format = '8') {
  if (typeof v === 'number') return v;
  let s = String(v ?? '').trim().replace(/"$/, ''), feet = 0;
  if (format === 'ft') {
    const m = s.match(/^(\d+)\s*'\s*(.*)$/);
    if (!m) return null;
    feet = Number(m[1]); s = m[2] || '0';
  }
  const m = s.match(/^(?:(\d+)(?:[ -]+(\d+)\/(\d+))?|(\d+)\/(\d+))$/);
  if (!m) return null;
  const top = Number(m[2] ?? m[4] ?? 0), bottom = Number(m[3] ?? m[5] ?? 1);
  if (![1, 2, 4, 8, 16].includes(bottom) || (bottom > 1 && top >= bottom)) return null;
  const x = Number(m[1] ?? 0) + top / bottom;
  if (!Number.isInteger(x * UNIT[format]) || (format === 'ft' && x >= 12)) return null;
  return feet * 12 + x;
}
export const isScore = (v, format) => v === '' || v == null || parse(v, format) != null;
export const EXAMPLE = { 16: '15 6/16', 8: '123 5/8', 2: '94 1/2', ft: '10\' 10"' };
export const total = (fields, values, format) => fields.reduce((t, f) =>
  t + (f.operation === 'subtract' ? -1 : 1) * (parse(values[f.key], format) ?? 0), 0);
// Saved numbers to editable text.
export const asText = (values, format) => Object.fromEntries(Object.entries(values || {}).map(([k, v]) => [k, fmt(v, format)]));
