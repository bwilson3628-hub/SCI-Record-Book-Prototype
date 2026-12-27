import { supabase } from './supabase';
// Supabase returns at most 1,000 rows per request, so read the list in pages.
export async function allSpecies(columns, openOnly = false) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    let q = supabase.from('sci_species').select(columns).order('common_name').order('id').range(from, from + 999);
    if (openOnly) q = q.eq('closed', false);
    const { data, error } = await q;
    if (error) return { data: rows, error };
    rows.push(...data);
    if (data.length < 1000) return { data: rows };
  }
}
