import { total, isDecimal } from '../lib/score';
export default function ScoreSheet({ species, method, values, onChange }) {
  const fields = species.measurement_methods.fields;
  const sum = total(fields, values), min = species[`min_score_${method}`];
  return (
    <section className="sheet">
      <h2>{species.common_name}: Method {species.measurement_methods.code}, {species.measurement_methods.name}</h2>
      {fields.map(f => (
        <label key={f.key} className="line">
          <span>{f.label}{f.operation === 'subtract' && <em className="text-red-800"> (subtract)</em>}</span>
          <input inputMode="decimal" className="w-32 text-right" value={values[f.key] ?? ''} aria-invalid={!isDecimal(values[f.key])}
            onChange={e => onChange({ ...values, [f.key]: e.target.value })} />
        </label>
      ))}
      <output className="line text-2xl font-bold"><span>Total score</span>{sum.toFixed(2)}</output>
      <p role="status">{min == null ? `No ${method} minimum on file.` : sum >= min ? `Meets the ${method} minimum of ${min}.` : `${(min - sum).toFixed(2)} short of the ${method} minimum of ${min}.`}</p>
    </section>
  );
}
