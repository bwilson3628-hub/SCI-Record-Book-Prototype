'use client';
export const FIELDS = [['name', 'Name'], ['sci_id', 'SCI ID'], ['address', 'Address line 1'], ['address2', 'Address line 2'], ['city', 'City'],
  ['state', 'State or province'], ['zip', 'Zip or postal code'], ['country', 'Country'], ['phone', 'Phone'], ['email', 'Email']];
export const profileFrom = (name, c) => Object.fromEntries(FIELDS.map(([k]) => [k, (k === 'name' ? name : c?.[k]) || '']));
export default function ProfileFields({ value, onChange, lockId }) {
  return (<div className="grid sm:grid-cols-2 gap-3">{FIELDS.map(([k, label]) =>
    <label key={k} className="grid">{label}<input value={value[k] || ''} readOnly={lockId && k === 'sci_id'}
      placeholder={lockId && k === 'sci_id' ? 'Assigned by SCI Headquarters' : ''} onChange={e => onChange({ ...value, [k]: e.target.value })} /></label>)}</div>);
}
