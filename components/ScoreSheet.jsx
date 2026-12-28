import { total, isScore, fmt, EXAMPLE } from '../lib/score';
export default function ScoreSheet({ species, method, values, onChange }) {
  const fields = species.measurement_methods.fields;
  const format = species.score_format || '8';
  const sum = total(fields, values, format), pre = method === 'bow' || method === 'crossbow' ? 'bow_' : '';
  const levels = ['gold', 'silver', 'bronze'].map(n => [n, species[pre + n]]).filter(([, v]) => v != null);
  const met = levels.find(([, v]) => sum >= v), next = [...levels].reverse().find(([, v]) => sum < v);
  return (
    <section className="sheet">
      <h2>{species.common_name}: Method {species.measurement_methods.code}, {species.measurement_methods.name}</h2>
      {fields.map(f => (
        <label key={f.key} className="line">
          <span>{f.label}{f.operation === 'subtract' && <em className="text-red-800"> (subtract)</em>}</span>
          <input placeholder={EXAMPLE[format]} className="w-32 text-right" value={values[f.key] ?? ''} aria-invalid={!isScore(values[f.key], format)}
            onChange={e => onChange({ ...values, [f.key]: e.target.value })} />
        </label>
      ))}
      <output className="line text-2xl font-bold"><span>Total score</span>{fmt(sum, format)}</output>
      <p role="status">{!levels.length ? 'No minimum listed.' : <>{met ? `Qualifies for ${met[0]}.` : 'Below the listed minimums.'}
        {!met || met[0] !== 'gold' ? next && ` ${fmt(next[1] - sum, format)} more for ${next[0]}.` : ''}</>}</p>
    </section>
  );
}
