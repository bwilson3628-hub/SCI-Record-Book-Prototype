create type app_role as enum ('member','measurer','admin');
create table profiles(id uuid primary key references auth.users on delete cascade, full_name text, role app_role not null default 'member');
create table measurement_methods(id serial primary key, code text unique not null, name text not null, fields jsonb not null);
create table sci_species(id serial primary key, common_name text unique not null, parent_group text, scientific_name text, continent text, sci_category text,
  method_id int not null references measurement_methods,
  min_score_rifle numeric(8,2), min_score_bow numeric(8,2), min_score_handgun numeric(8,2), min_score_muzzleloader numeric(8,2));
create table harvests(id uuid primary key default gen_random_uuid(), member_id uuid references profiles default auth.uid(),
  species_id int not null references sci_species, harvest_date date not null, country text not null, outfitter text,
  method_of_take text not null check(method_of_take in ('rifle','bow','handgun','muzzleloader')),
  classification text not null check(classification in ('free_range','estate')),
  measurer_name text, notes text, field_photo_url text, score_sheet_scan_url text,
  score_breakdown jsonb not null default '{}', total_score numeric(9,2),
  status text not null default 'pending' check(status in ('pending','approved','rejected')),
  review_notes text, reviewed_by uuid references profiles, reviewed_at timestamptz, created_at timestamptz default now());

create function my_role() returns app_role language sql stable security definer set search_path=public as
$$ select role from profiles where id=auth.uid() $$;

create function new_user() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into profiles(id,full_name) values(new.id,coalesce(new.raw_user_meta_data->>'full_name','Member '||left(new.id::text,6))); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();

-- The database, not the browser, owns the total.
create function score_harvest() returns trigger language plpgsql security definer set search_path=public as $$
declare f jsonb; v numeric; t numeric := 0;
begin
  if new.score_breakdown <> '{}'::jsonb then
    for f in select jsonb_array_elements(m.fields) from measurement_methods m join sci_species s on s.method_id=m.id where s.id=new.species_id loop
      v := coalesce((new.score_breakdown->>(f->>'key'))::numeric,0);
      if v < 0 then raise 'Measurements cannot be negative'; end if;
      t := t + case when f->>'operation'='subtract' then -v else v end;
    end loop;
    new.total_score := t;
  elsif coalesce(my_role(),'member') <> 'admin' and tg_op='INSERT' then raise 'A score sheet is required';
  end if;
  return new;
end $$;
create trigger score before insert or update on harvests for each row execute function score_harvest();

alter table profiles enable row level security;
alter table measurement_methods enable row level security;
alter table sci_species enable row level security;
alter table harvests enable row level security;
create policy p_read on profiles for select using(id=auth.uid() or my_role() in ('measurer','admin'));
create policy p_admin on profiles for update using(my_role()='admin');
create policy m_read on measurement_methods for select using(true);
create policy m_admin on measurement_methods for all using(my_role()='admin');
create policy s_read on sci_species for select using(true);
create policy s_admin on sci_species for all using(my_role()='admin');
create policy h_read on harvests for select using(member_id=auth.uid() or my_role() in ('measurer','admin'));
create policy h_submit on harvests for insert with check(member_id=auth.uid() and status='pending' and reviewed_by is null and reviewed_at is null);
create policy h_import on harvests for insert with check(my_role()='admin');
create policy h_review on harvests for update using(my_role()='admin' or (my_role()='measurer' and member_id is distinct from auth.uid()));

insert into storage.buckets(id,name,public) values('harvest-files','harvest-files',false);
create policy f_up on storage.objects for insert to authenticated with check(bucket_id='harvest-files' and (storage.foldername(name))[1]=auth.uid()::text);
create policy f_read on storage.objects for select to authenticated using(bucket_id='harvest-files' and ((storage.foldername(name))[1]=auth.uid()::text or my_role() in ('measurer','admin')));

-- SAMPLE templates only: replace with the line items from the official SCI forms.
insert into measurement_methods(code,name,fields) values
('1','Spiral / Simple Horns','[{"key":"len_l","label":"Left horn length","operation":"add"},{"key":"len_r","label":"Right horn length","operation":"add"},{"key":"base_l","label":"Left base circumference","operation":"add"},{"key":"base_r","label":"Right base circumference","operation":"add"}]'),
('17','Typical Antlers','[{"key":"beam_l","label":"Left main beam","operation":"add"},{"key":"beam_r","label":"Right main beam","operation":"add"},{"key":"spread","label":"Inside spread","operation":"add"},{"key":"tines","label":"Total tine length","operation":"add"},{"key":"deductions","label":"Symmetry deductions","operation":"subtract"}]'),
('18','Non-Typical Antlers','[{"key":"beam_l","label":"Left main beam","operation":"add"},{"key":"beam_r","label":"Right main beam","operation":"add"},{"key":"spread","label":"Inside spread","operation":"add"},{"key":"tines","label":"Typical tine length","operation":"add"},{"key":"abnormal","label":"Abnormal points","operation":"add"}]'),
('19','Skulls','[{"key":"length","label":"Skull length","operation":"add"},{"key":"width","label":"Skull width","operation":"add"}]'),
('21','Tusks','[{"key":"len_l","label":"Left tusk length","operation":"add"},{"key":"len_r","label":"Right tusk length","operation":"add"},{"key":"circ_l","label":"Left circumference","operation":"add"},{"key":"circ_r","label":"Right circumference","operation":"add"}]');

-- SEED SPECIES. Minimum scores are left empty: import the official figures.
insert into sci_species(common_name,scientific_name,parent_group,continent,method_id)
select v.n, v.s, v.g, v.c, m.id from (values
('Greater kudu','Tragelaphus strepsiceros','Antelope','Africa','1'),
('Nyala','Tragelaphus angasii','Antelope','Africa','1'),
('Common eland','Tragelaphus oryx','Antelope','Africa','1'),
('Impala','Aepyceros melampus','Antelope','Africa','1'),
('Gemsbok','Oryx gazella','Antelope','Africa','1'),
('Sable antelope','Hippotragus niger','Antelope','Africa','1'),
('Springbok','Antidorcas marsupialis','Antelope','Africa','1'),
('Blackbuck','Antilope cervicapra','Antelope','Asia','1'),
('Alpine ibex','Capra ibex','Sheep & Goats','Europe','1'),
('Alpine chamois','Rupicapra rupicapra','Sheep & Goats','Europe','1'),
('European mouflon','Ovis gmelini','Sheep & Goats','Europe','1'),
('White-tailed deer (typical)','Odocoileus virginianus','Deer','North America','17'),
('White-tailed deer (non-typical)','Odocoileus virginianus','Deer','North America','18'),
('Mule deer','Odocoileus hemionus','Deer','North America','17'),
('Red deer','Cervus elaphus','Deer','Europe','17'),
('Roe deer','Capreolus capreolus','Deer','Europe','17'),
('Rocky Mountain elk','Cervus canadensis','Deer','North America','17'),
('American black bear','Ursus americanus','Bears','North America','19'),
('Leopard','Panthera pardus','Cats','Africa','19'),
('Common warthog','Phacochoerus africanus','Pigs','Africa','21')
) v(n,s,g,c,code) join measurement_methods m on m.code=v.code;

-- AWARDS. Sample club rules, not official SCI criteria. A tier counts distinct animals.
create table awards(id serial primary key, name text unique not null, description text, continent text, parent_group text, tiers jsonb not null);
alter table awards enable row level security;
create policy a_read on awards for select using(true);
create policy a_admin on awards for all using(my_role()='admin');
insert into awards(name,description,continent,parent_group,tiers) values
('African Plains','Animals taken in the African catalog','Africa',null,'{"Copper":2,"Bronze":4,"Silver":6,"Gold":8,"Grand Slam":10}'),
('Deer of the World','Distinct deer',null,'Deer','{"Copper":1,"Bronze":2,"Silver":3,"Gold":4,"Grand Slam":5}'),
('Around the World','Any species in the catalog',null,null,'{"Copper":3,"Bronze":6,"Silver":9,"Gold":12,"Grand Slam":15}');

-- Computed on read, so approvals and reversals show up at once.
create function award_progress() returns table(member_id uuid, member text, award text, description text, taken int, tier text, next_tier text, next_at int)
language sql stable security definer set search_path=public as $$
  with c as (
    select p.id, p.full_name, a.id aid, a.name, a.description, a.tiers, count(distinct s.scientific_name)::int n
    from profiles p cross join awards a
    left join (harvests h join sci_species s on s.id=h.species_id)
      on h.member_id=p.id and h.status='approved'
      and (a.continent is null or s.continent=a.continent) and (a.parent_group is null or s.parent_group=a.parent_group)
    where p.id=auth.uid() or my_role() in ('measurer','admin')
    group by p.id, a.id)
  select id, full_name, name, description, n,
    (select key from jsonb_each_text(tiers) where value::int<=n order by value::int desc limit 1),
    nx.key, nx.value::int
  from c left join lateral (select key,value from jsonb_each_text(tiers) where value::int>n order by value::int limit 1) nx on true
  order by full_name, aid $$;

-- Members see approved trophies only, without notes or uploaded files.
create function record_book() returns table(id uuid, rank bigint, hunter text, species text, continent text, method_of_take text, classification text,
  total_score numeric, harvest_date date, country text, measurer_name text, score_breakdown jsonb, method_code text, fields jsonb)
language sql stable security definer set search_path=public as $$
  select h.id, rank() over(partition by h.species_id, h.classification order by h.total_score desc),
    coalesce(p.full_name,'Club archive'), s.common_name, s.continent, h.method_of_take, h.classification,
    h.total_score, h.harvest_date, h.country, h.measurer_name, h.score_breakdown, m.code, m.fields
  from harvests h join sci_species s on s.id=h.species_id join measurement_methods m on m.id=s.method_id
  left join profiles p on p.id=h.member_id
  where h.status='approved' and auth.uid() is not null
  order by s.common_name, h.classification, 2 $$;
revoke execute on function record_book(), award_progress() from public, anon;
grant execute on function record_book(), award_progress() to authenticated;

-- After signing up, make yourself admin:
-- update profiles set role='admin' where id=(select id from auth.users where email='you@example.com');
