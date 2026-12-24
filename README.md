# Record Book

Needs Node.js 20+ and a Supabase project.

1. In the Supabase SQL editor, run `supabase/schema.sql` once, on a fresh project. It creates tables, policies, the storage bucket and seed data.
2. `cp .env.local.example .env.local`, then add your project URL, anon key and Anthropic API key.
3. `npm install`, then `npm run dev`, and open http://localhost:3000.
4. Create an account at /login, then run the admin statement at the end of the schema.
5. At /admin/import, add official minimums (species CSV, matching the seeded names; fill every column, blanks overwrite).

## Before real use
- The measurement templates are placeholders, not official SCI forms. No minimum scores are seeded. Award rules are samples.
- Confirm you have SCI's permission to use its name, forms and tables.
- Admin pages rely on database row-level security; there is no route-level redirect.
- Ranks are per species and classification, across all methods of take.
- PDF uploads are capped at 4 MB.
