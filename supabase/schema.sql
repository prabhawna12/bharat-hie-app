-- ============================================================
-- Bharat HIE Portal — v1 core-chain schema (Supabase / Postgres)
-- Model: STAFF = auth users (profiles). PATIENTS = patients table,
-- registered by PHC/ASHA, linked to an auth user on phone login.
-- Paste into Supabase → SQL Editor → Run. Safe to re-run (drops first).
-- ============================================================

create extension if not exists "pgcrypto";

-- ---------- Clean slate (dev; DB has no real data yet) ----------
drop table if exists notifications, referrals, lab_orders, pharmacy_orders,
  prescriptions, consultations, vitals, documents, screenings,
  patients, profiles, centres cascade;
drop type if exists user_role, gov_level, risk_level, consult_status, order_status cascade;

-- ---------- Enums ----------
create type user_role as enum
  ('patient','asha','phc','doctor','pharmacy','lab','bpo','dist_hospital','gov','admin');
create type gov_level as enum ('panchayat','taluka','district','state','country');
create type risk_level as enum ('normal','elevated','red');
create type consult_status as enum ('requested','scheduled','completed','cancelled');
create type order_status as enum ('pending','accepted','ready','fulfilled','cancelled');

-- ---------- Centres (AAM / PHC / CHC / dist hospital / pharmacy / lab) ----------
create table centres (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'AAM',
  code text unique,
  panchayat text, taluka text, district text, state text, country text default 'India',
  lat double precision, lng double precision,
  created_at timestamptz not null default now()
);

-- ---------- Profiles: one row per STAFF/auth user ----------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null default 'patient',
  full_name text, phone text, email text,
  centre_id uuid references centres(id),
  gov_lvl gov_level, gov_area text, district text, state text,
  meta jsonb not null default '{}'::jsonb,   -- role-specific fields (license no, pharmacy id, ABHA, etc.)
  created_at timestamptz not null default now()
);

-- ---------- Patients: registered by PHC/ASHA; linked on phone login ----------
create table patients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text, gender text, dob date, age int, abha_id text,
  village text, panchayat text, taluka text, district text, state text,
  centre_id uuid references centres(id),
  created_by uuid references profiles(id),
  linked_user uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index on patients (phone);
create index on patients (linked_user);

-- ---------- Screenings ----------
create table screenings (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  centre_id uuid references centres(id),
  performed_by uuid references profiles(id),
  bp_sys int, bp_dia int, pulse int, temp_c numeric(4,1), spo2 int,
  ecg_note text, ecg_url text, height_cm numeric(5,1), weight_kg numeric(5,1),
  blood_sugar int, risk risk_level not null default 'normal', notes text,
  created_at timestamptz not null default now()
);

-- ---------- Documents / old reports ----------
create table documents (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  title text not null, file_url text, kind text default 'report',
  created_at timestamptz not null default now()
);

-- ---------- Self-reported vitals ----------
create table vitals (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  kind text not null, value_num numeric, value_txt text,
  recorded_at timestamptz not null default now()
);

-- ---------- Consultations ----------
create table consultations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  doctor_id uuid references profiles(id),
  screening_id uuid references screenings(id),
  status consult_status not null default 'requested',
  scheduled_at timestamptz, reason text, doctor_notes text,
  created_at timestamptz not null default now()
);

-- ---------- Prescriptions ----------
create table prescriptions (
  id uuid primary key default gen_random_uuid(),
  consultation_id uuid references consultations(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  doctor_id uuid references profiles(id),
  medicines jsonb not null default '[]',
  lab_tests jsonb not null default '[]',
  advice text, created_at timestamptz not null default now()
);

-- ---------- Pharmacy & lab fulfilment ----------
create table pharmacy_orders (
  id uuid primary key default gen_random_uuid(),
  prescription_id uuid references prescriptions(id) on delete cascade,
  patient_id uuid references patients(id),
  pharmacy_id uuid references centres(id),
  status order_status not null default 'pending',
  created_at timestamptz not null default now()
);
create table lab_orders (
  id uuid primary key default gen_random_uuid(),
  prescription_id uuid references prescriptions(id) on delete cascade,
  patient_id uuid references patients(id),
  lab_id uuid references centres(id),
  tests jsonb not null default '[]',
  status order_status not null default 'pending',
  created_at timestamptz not null default now()
);

-- ---------- Referrals (red alerts) ----------
create table referrals (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  screening_id uuid references screenings(id),
  from_centre uuid references centres(id),
  to_centre uuid references centres(id),
  reason text, status text not null default 'open',
  handled_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

-- ---------- Notifications ----------
create table notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid references profiles(id) on delete cascade,
  role_target user_role, centre_id uuid references centres(id),
  patient_id uuid references patients(id) on delete cascade,
  type text not null, title text not null, body text,
  data jsonb not null default '{}',
  channels text[] not null default '{inapp}',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================
-- Triggers
-- ============================================================

-- New auth user -> profile; link any patient rows by phone
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare rl user_role;
begin
  rl := coalesce((new.raw_user_meta_data->>'role')::user_role, 'patient');
  insert into public.profiles (id, role, full_name, phone, email, meta)
  values (new.id, rl, new.raw_user_meta_data->>'full_name',
          coalesce(new.phone, new.raw_user_meta_data->>'phone'), new.email,
          coalesce(new.raw_user_meta_data->'meta','{}'::jsonb))
  on conflict (id) do nothing;

  if coalesce(new.phone, new.raw_user_meta_data->>'phone') is not null then
    update public.patients
      set linked_user = new.id
      where linked_user is null
        and regexp_replace(phone,'[^0-9]','','g')
            like '%' || right(regexp_replace(coalesce(new.phone, new.raw_user_meta_data->>'phone'),'[^0-9]','','g'),10);
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Screening: risk in BEFORE (modifies row), notifications + referral in AFTER
-- (the screening row must exist before referrals can FK-reference it).
create or replace function screening_set_risk() returns trigger
language plpgsql set search_path = public as $$
declare lvl risk_level := 'normal';
begin
  if (new.bp_sys >= 180 or new.bp_dia >= 110 or new.spo2 < 90
      or new.pulse >= 120 or new.pulse <= 45 or new.temp_c >= 39.5
      or new.blood_sugar >= 300) then lvl := 'red';
  elsif (new.bp_sys >= 140 or new.bp_dia >= 90 or new.pulse >= 100
      or new.temp_c >= 38 or new.blood_sugar >= 200) then lvl := 'elevated';
  end if;
  new.risk := lvl;
  return new;
end $$;

create or replace function screening_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare pname text;
begin
  select full_name into pname from patients where id = new.patient_id;
  insert into notifications (role_target, centre_id, patient_id, type, title, body, data, channels)
  values ('doctor', new.centre_id, new.patient_id, 'screening', 'New screening recorded',
    coalesce(pname,'A patient') || ' completed a screening (' || new.risk || ').',
    jsonb_build_object('screening_id',new.id,'patient_id',new.patient_id,'risk',new.risk),
    case when new.risk='red' then '{inapp,sms}'::text[] else '{inapp}'::text[] end);
  if new.risk = 'red' then
    insert into referrals (patient_id, screening_id, from_centre, reason)
    values (new.patient_id, new.id, new.centre_id, 'Red alert from screening');
    insert into notifications (role_target, patient_id, type, title, body, data, channels)
    values ('bpo', new.patient_id, 'red_alert', 'RED ALERT — patient needs follow-up',
      coalesce(pname,'A patient') || ' has critical vitals. Contact ASHA/patient.',
      jsonb_build_object('screening_id',new.id,'patient_id',new.patient_id),
      '{inapp,sms,call}'::text[]);
  end if;
  return null;
end $$;
drop trigger if exists trg_screening_insert on screenings;
drop trigger if exists trg_screening_risk on screenings;
drop trigger if exists trg_screening_after on screenings;
create trigger trg_screening_risk before insert on screenings
  for each row execute function screening_set_risk();
create trigger trg_screening_after after insert on screenings
  for each row execute function screening_after_insert();

-- Prescription -> notify patient + pharmacy/lab orders + notify them
create or replace function on_prescription_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (patient_id, type, title, body, data, channels)
  values (new.patient_id, 'prescription', 'Your prescription is ready',
    'The doctor has added a prescription to your account.',
    jsonb_build_object('prescription_id',new.id), '{inapp,sms}'::text[]);

  if jsonb_array_length(new.medicines) > 0 then
    insert into pharmacy_orders (prescription_id, patient_id) values (new.id, new.patient_id);
    insert into notifications (role_target, patient_id, type, title, body, data, channels)
    values ('pharmacy', new.patient_id, 'order', 'New pharmacy order',
      'A new prescription needs to be fulfilled.',
      jsonb_build_object('prescription_id',new.id), '{inapp,sms}'::text[]);
  end if;
  if jsonb_array_length(new.lab_tests) > 0 then
    insert into lab_orders (prescription_id, patient_id, tests)
      values (new.id, new.patient_id, new.lab_tests);
    insert into notifications (role_target, patient_id, type, title, body, data, channels)
    values ('lab', new.patient_id, 'order', 'New lab order',
      'A new lab test order needs processing.',
      jsonb_build_object('prescription_id',new.id), '{inapp,sms}'::text[]);
  end if;
  return new;
end $$;
drop trigger if exists trg_prescription_insert on prescriptions;
create trigger trg_prescription_insert after insert on prescriptions
  for each row execute function on_prescription_insert();

-- ============================================================
-- Row Level Security
-- ============================================================
alter table centres enable row level security;
alter table profiles enable row level security;
alter table patients enable row level security;
alter table screenings enable row level security;
alter table documents enable row level security;
alter table vitals enable row level security;
alter table consultations enable row level security;
alter table prescriptions enable row level security;
alter table pharmacy_orders enable row level security;
alter table lab_orders enable row level security;
alter table referrals enable row level security;
alter table notifications enable row level security;

create or replace function my_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() $$;

-- is the given patient linked to me (patient login)?
create or replace function owns_patient(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from patients where id = pid and linked_user = auth.uid()) $$;

-- staff = any non-patient role
create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role from profiles where id = auth.uid()) <> 'patient', false) $$;

-- centres: all signed-in read; admin writes
create policy centres_read on centres for select to authenticated using (true);
create policy centres_write on centres for all to authenticated
  using (my_role() in ('admin','phc')) with check (my_role() in ('admin','phc'));

-- profiles: self + staff read; self update
create policy prof_sel on profiles for select to authenticated
  using (id = auth.uid() or is_staff());
create policy prof_upd on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- patients: owner (linked) + staff read; phc/asha/admin insert; phc/admin or owner update
create policy pat_sel on patients for select to authenticated
  using (linked_user = auth.uid() or is_staff());
create policy pat_ins on patients for insert to authenticated
  with check (my_role() in ('phc','asha','admin'));
create policy pat_upd on patients for update to authenticated
  using (linked_user = auth.uid() or my_role() in ('phc','asha','admin')) with check (true);

-- screenings: owner + staff read; phc/asha/doctor insert
create policy scr_sel on screenings for select to authenticated
  using (owns_patient(patient_id) or is_staff());
create policy scr_ins on screenings for insert to authenticated
  with check (my_role() in ('phc','asha','doctor','admin'));

-- documents & vitals: owner + clinical staff
create policy doc_all on documents for all to authenticated
  using (owns_patient(patient_id) or my_role() in ('doctor','phc','asha','admin'))
  with check (owns_patient(patient_id) or my_role() in ('doctor','phc','asha','admin'));
create policy vit_all on vitals for all to authenticated
  using (owns_patient(patient_id) or my_role() in ('doctor','phc','asha','admin'))
  with check (owns_patient(patient_id) or my_role() in ('doctor','phc','asha','admin'));

-- consultations
create policy con_sel on consultations for select to authenticated
  using (owns_patient(patient_id) or doctor_id = auth.uid() or is_staff());
create policy con_ins on consultations for insert to authenticated
  with check (owns_patient(patient_id) or my_role() in ('doctor','phc','asha','admin'));
create policy con_upd on consultations for update to authenticated
  using (doctor_id = auth.uid() or my_role() in ('phc','admin')) with check (true);

-- prescriptions
create policy rx_sel on prescriptions for select to authenticated
  using (owns_patient(patient_id) or doctor_id = auth.uid()
    or my_role() in ('pharmacy','lab','phc','admin'));
create policy rx_ins on prescriptions for insert to authenticated
  with check (my_role() in ('doctor','admin'));

-- orders
create policy po_all on pharmacy_orders for all to authenticated
  using (owns_patient(patient_id) or my_role() in ('pharmacy','admin'))
  with check (my_role() in ('pharmacy','doctor','admin'));
create policy lo_all on lab_orders for all to authenticated
  using (owns_patient(patient_id) or my_role() in ('lab','admin'))
  with check (my_role() in ('lab','doctor','admin'));

-- referrals
create policy ref_all on referrals for all to authenticated
  using (my_role() in ('bpo','dist_hospital','gov','admin','phc','asha'))
  with check (my_role() in ('bpo','dist_hospital','admin'));

-- notifications: my own, my role's, or for my linked patient
create policy notif_sel on notifications for select to authenticated
  using (recipient_id = auth.uid() or role_target = my_role()
    or (patient_id is not null and owns_patient(patient_id)) or my_role()='admin');
create policy notif_upd on notifications for update to authenticated
  using (recipient_id = auth.uid() or role_target = my_role()
    or (patient_id is not null and owns_patient(patient_id))) with check (true);

-- ============================================================
-- Grants (RLS still governs row access; roles need table privileges)
-- ============================================================
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
alter default privileges in schema public
  grant select, insert, update, delete on tables to anon, authenticated;

alter publication supabase_realtime add table notifications;
