import { total, isDecimal } from '../lib/score';
export default function ScoreSheet({ species, method, values, onChange }) {
  const fields = species.measurement_methods.fields;
  const sum = total(fields, values), pre = method === 'bow' || method === 'crossbow' ? 'bow_' : '';
  const levels = ['gold', 'silver', 'bronze'].map(n => [n, species[pre + n]]).filter(([, v]) => v != null);
  const met = levels.find(([, v]) => sum >= v), next = [...levels].reverse().find(([, v]) => sum < v);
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
      <p role="status">{!levels.length ? 'No minimum listed.' : <>{met ? `Qualifies for ${met[0]}.` : 'Below the listed minimums.'}
        {!met || met[0] !== 'gold' ? next && ` ${(next[1] - sum).toFixed(2)} more for ${next[0]}.` : ''}</>}</p>
    </section>
  );
}
