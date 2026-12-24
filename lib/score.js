export const isDecimal = v => v === '' || v == null || /^\d+(\.\d{1,2})?$/.test(String(v));
// Sum in hundredths to avoid floating-point drift.
export const total = (fields, values) => fields.reduce((t, f) =>
  t + (f.operation === 'subtract' ? -1 : 1) * Math.round((Number(values[f.key]) || 0) * 100), 0) / 100;
