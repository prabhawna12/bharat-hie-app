-- ============================================================
-- Bharat HIE Portal — v1 core-chain schema (Supabase / Postgres)
-- Paste this whole file into Supabase → SQL Editor → Run.
-- It is idempotent-ish: safe to re-run during development.
-- ============================================================

-- ---------- Extensions ----------
create extension if not exists "pgcrypto";

-- ---------- Enums ----------
do $$ begin
  create type user_role as enum (
    'patient','asha','phc','doctor','pharmacy','lab',
    'bpo','dist_hospital','gov','admin'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type gov_level as enum ('panchayat','taluka','district','state','country');
exception when duplicate_object then null; end $$;

do $$ begin
  create type risk_level as enum ('normal','elevated','red');
exception when duplicate_object then null; end $$;

do $$ begin
  create type consult_status as enum ('requested','scheduled','completed','cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type order_status as enum ('pending','accepted','ready','fulfilled','cancelled');
exception when duplicate_object then null; end $$;

-- ---------- Geography / centres ----------
create table if not exists centres (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  kind        text not null default 'AAM',      -- AAM / PHC / CHC / dist_hospital / pharmacy / lab
  code        text unique,
  panchayat   text,
  taluka      text,
  district    text,
  state       text,
  country     text default 'India',
  lat         double precision,
  lng         double precision,
  created_at  timestamptz not null default now()
);

-- ---------- Profiles (one row per auth user) ----------
create table if not exists profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  role        user_role not null default 'patient',
  full_name   text,
  phone       text,
  gender      text,
  dob         date,
  abha_id     text,
  centre_id   uuid references centres(id),
  gov_lvl     gov_level,            -- for role='gov'
  gov_area    text,                 -- the area name they oversee
  district    text,
  state       text,
  created_at  timestamptz not null default now()
);

-- ---------- Screenings (BP / ECG / pulse / temp ...) ----------
create table if not exists screenings (
  id            uuid primary key default gen_random_uuid(),
  patient_id    uuid not null references profiles(id) on delete cascade,
  centre_id     uuid references centres(id),
  performed_by  uuid references profiles(id),         -- phc/asha user
  bp_sys        int,
  bp_dia        int,
  pulse         int,
  temp_c        numeric(4,1),
  spo2          int,
  ecg_note      text,
  ecg_url       text,
  height_cm     numeric(5,1),
  weight_kg     numeric(5,1),
  blood_sugar   int,
  risk          risk_level not null default 'normal',
  notes         text,
  created_at    timestamptz not null default now()
);

-- ---------- Patient-uploaded documents / old reports ----------
create table if not exists documents (
  id          uuid primary key default gen_random_uuid(),
  patient_id  uuid not null references profiles(id) on delete cascade,
  title       text not null,
  file_url    text,
  kind        text default 'report',
  created_at  timestamptz not null default now()
);

-- ---------- Self-reported vitals (patient updates) ----------
create table if not exists vitals (
  id          uuid primary key default gen_random_uuid(),
  patient_id  uuid not null references profiles(id) on delete cascade,
  kind        text not null,            -- bp / sugar / weight / pulse ...
  value_num   numeric,
  value_txt   text,
  recorded_at timestamptz not null default now()
);

-- ---------- Consultations ----------
create table if not exists consultations (
  id            uuid primary key default gen_random_uuid(),
  patient_id    uuid not null references profiles(id) on delete cascade,
  doctor_id     uuid references profiles(id),
  screening_id  uuid references screenings(id),
  status        consult_status not null default 'requested',
  scheduled_at  timestamptz,
  reason        text,
  doctor_notes  text,
  created_at    timestamptz not null default now()
);

-- ---------- Prescriptions ----------
create table if not exists prescriptions (
  id              uuid primary key default gen_random_uuid(),
  consultation_id uuid references consultations(id) on delete cascade,
  patient_id      uuid not null references profiles(id) on delete cascade,
  doctor_id       uuid references profiles(id),
  medicines       jsonb not null default '[]',   -- [{name,dose,freq,days}]
  lab_tests       jsonb not null default '[]',   -- [{name}]
  advice          text,
  created_at      timestamptz not null default now()
);

-- ---------- Pharmacy & lab fulfilment ----------
create table if not exists pharmacy_orders (
  id              uuid primary key default gen_random_uuid(),
  prescription_id uuid references prescriptions(id) on delete cascade,
  patient_id      uuid references profiles(id),
  pharmacy_id     uuid references centres(id),
  status          order_status not null default 'pending',
  created_at      timestamptz not null default now()
);

create table if not exists lab_orders (
  id              uuid primary key default gen_random_uuid(),
  prescription_id uuid references prescriptions(id) on delete cascade,
  patient_id      uuid references profiles(id),
  lab_id          uuid references centres(id),
  tests           jsonb not null default '[]',
  status          order_status not null default 'pending',
  created_at      timestamptz not null default now()
);

-- ---------- Referrals (red alerts → district hospital) ----------
create table if not exists referrals (
  id            uuid primary key default gen_random_uuid(),
  patient_id    uuid not null references profiles(id) on delete cascade,
  screening_id  uuid references screenings(id),
  from_centre   uuid references centres(id),
  to_centre     uuid references centres(id),
  reason        text,
  status        text not null default 'open',   -- open / contacted / closed
  handled_by    uuid references profiles(id),    -- bpo user
  created_at    timestamptz not null default now()
);

-- ---------- Notifications (in-app / dashboard; SMS/call sent by edge fn) ----------
create table if not exists notifications (
  id            uuid primary key default gen_random_uuid(),
  recipient_id  uuid references profiles(id) on delete cascade,
  role_target   user_role,                -- optional broadcast to a role
  centre_id     uuid references centres(id),
  type          text not null,            -- screening / red_alert / consult / prescription / order
  title         text not null,
  body          text,
  data          jsonb not null default '{}',
  channels      text[] not null default '{inapp}',   -- inapp / sms / call / email
  read          boolean not null default false,
  created_at    timestamptz not null default now()
);

-- ============================================================
-- Triggers: auto profile, risk scoring, event notifications
-- ============================================================

-- New auth user -> profile row (role/name/phone come from signup metadata)
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, role, full_name, phone)
  values (
    new.id,
    coalesce((new.raw_user_meta_data->>'role')::user_role, 'patient'),
    new.raw_user_meta_data->>'full_name',
    coalesce(new.phone, new.raw_user_meta_data->>'phone')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- Screening -> compute risk + notify doctors/bpo on red alert + create referral
create or replace function on_screening_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  lvl risk_level := 'normal';
  pname text;
begin
  if (new.bp_sys >= 180 or new.bp_dia >= 110 or new.spo2 < 90
      or new.pulse >= 120 or new.pulse <= 45 or new.temp_c >= 39.5
      or new.blood_sugar >= 300) then
    lvl := 'red';
  elsif (new.bp_sys >= 140 or new.bp_dia >= 90 or new.pulse >= 100
      or new.temp_c >= 38 or new.blood_sugar >= 200) then
    lvl := 'elevated';
  end if;
  new.risk := lvl;

  select full_name into pname from profiles where id = new.patient_id;

  -- notify doctors in the same centre
  insert into notifications (role_target, centre_id, type, title, body, data, channels)
  values ('doctor', new.centre_id, 'screening',
    'New screening recorded',
    coalesce(pname,'A patient') || ' completed a screening (' || lvl || ').',
    jsonb_build_object('screening_id', new.id, 'patient_id', new.patient_id, 'risk', lvl),
    case when lvl='red' then '{inapp,sms}'::text[] else '{inapp}'::text[] end);

  -- red alert -> referral + bpo notification (sms+call)
  if lvl = 'red' then
    insert into referrals (patient_id, screening_id, from_centre, reason)
    values (new.patient_id, new.id, new.centre_id, 'Red alert from screening');

    insert into notifications (role_target, type, title, body, data, channels)
    values ('bpo', 'red_alert',
      'RED ALERT — patient needs follow-up',
      coalesce(pname,'A patient') || ' has critical vitals. Contact ASHA/patient.',
      jsonb_build_object('screening_id', new.id, 'patient_id', new.patient_id),
      '{inapp,sms,call}'::text[]);
  end if;

  return new;
end $$;

drop trigger if exists trg_screening_insert on screenings;
create trigger trg_screening_insert
  before insert on screenings
  for each row execute function on_screening_insert();

-- Prescription -> notify patient + create pharmacy/lab orders + notify them
create or replace function on_prescription_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (recipient_id, type, title, body, data, channels)
  values (new.patient_id, 'prescription',
    'Your prescription is ready',
    'The doctor has added a prescription to your account.',
    jsonb_build_object('prescription_id', new.id),
    '{inapp,sms}'::text[]);

  if jsonb_array_length(new.medicines) > 0 then
    insert into pharmacy_orders (prescription_id, patient_id) values (new.id, new.patient_id);
    insert into notifications (role_target, type, title, body, data, channels)
    values ('pharmacy', 'order',
      'New pharmacy order',
      'A new prescription needs to be fulfilled.',
      jsonb_build_object('prescription_id', new.id), '{inapp,sms}'::text[]);
  end if;

  if jsonb_array_length(new.lab_tests) > 0 then
    insert into lab_orders (prescription_id, patient_id, tests)
      values (new.id, new.patient_id, new.lab_tests);
    insert into notifications (role_target, type, title, body, data, channels)
    values ('lab', 'order',
      'New lab order',
      'A new lab test order needs processing.',
      jsonb_build_object('prescription_id', new.id), '{inapp,sms}'::text[]);
  end if;

  return new;
end $$;

drop trigger if exists trg_prescription_insert on prescriptions;
create trigger trg_prescription_insert
  after insert on prescriptions
  for each row execute function on_prescription_insert();

-- ============================================================
-- Row Level Security (pragmatic v1)
-- ============================================================
alter table profiles        enable row level security;
alter table screenings      enable row level security;
alter table documents       enable row level security;
alter table vitals          enable row level security;
alter table consultations   enable row level security;
alter table prescriptions   enable row level security;
alter table pharmacy_orders enable row level security;
alter table lab_orders      enable row level security;
alter table referrals       enable row level security;
alter table notifications   enable row level security;
alter table centres         enable row level security;

-- helper: current user's role
create or replace function my_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

-- centres: everyone signed-in can read; admin writes
drop policy if exists centres_read on centres;
create policy centres_read on centres for select to authenticated using (true);
drop policy if exists centres_admin on centres;
create policy centres_admin on centres for all to authenticated
  using (my_role() = 'admin') with check (my_role() = 'admin');

-- profiles: a user sees own row; staff roles can read others; user updates own
drop policy if exists profiles_self on profiles;
create policy profiles_self on profiles for select to authenticated
  using (id = auth.uid()
    or my_role() in ('phc','asha','doctor','bpo','dist_hospital','gov','admin'));
drop policy if exists profiles_upd on profiles;
create policy profiles_upd on profiles for update to authenticated
  using (id = auth.uid() or my_role() in ('phc','admin'))
  with check (true);
drop policy if exists profiles_ins on profiles;
create policy profiles_ins on profiles for insert to authenticated
  with check (id = auth.uid() or my_role() in ('phc','asha','admin'));

-- screenings: patient sees own; staff read/insert
drop policy if exists scr_sel on screenings;
create policy scr_sel on screenings for select to authenticated
  using (patient_id = auth.uid()
    or my_role() in ('phc','asha','doctor','bpo','dist_hospital','gov','admin'));
drop policy if exists scr_ins on screenings;
create policy scr_ins on screenings for insert to authenticated
  with check (my_role() in ('phc','asha','doctor','admin'));

-- documents & vitals: owned by patient
drop policy if exists doc_all on documents;
create policy doc_all on documents for all to authenticated
  using (patient_id = auth.uid() or my_role() in ('doctor','phc','admin'))
  with check (patient_id = auth.uid() or my_role() in ('doctor','phc','admin'));
drop policy if exists vit_all on vitals;
create policy vit_all on vitals for all to authenticated
  using (patient_id = auth.uid() or my_role() in ('doctor','phc','admin'))
  with check (patient_id = auth.uid() or my_role() in ('doctor','phc','admin'));

-- consultations: patient + doctor + staff
drop policy if exists con_sel on consultations;
create policy con_sel on consultations for select to authenticated
  using (patient_id = auth.uid() or doctor_id = auth.uid()
    or my_role() in ('phc','bpo','dist_hospital','gov','admin'));
drop policy if exists con_ins on consultations;
create policy con_ins on consultations for insert to authenticated
  with check (patient_id = auth.uid() or my_role() in ('doctor','phc','admin'));
drop policy if exists con_upd on consultations;
create policy con_upd on consultations for update to authenticated
  using (doctor_id = auth.uid() or my_role() in ('phc','admin')) with check (true);

-- prescriptions: patient read; doctor insert
drop policy if exists rx_sel on prescriptions;
create policy rx_sel on prescriptions for select to authenticated
  using (patient_id = auth.uid() or doctor_id = auth.uid()
    or my_role() in ('pharmacy','lab','phc','admin'));
drop policy if exists rx_ins on prescriptions;
create policy rx_ins on prescriptions for insert to authenticated
  with check (my_role() in ('doctor','admin'));

-- orders: patient + the fulfilling role
drop policy if exists po_all on pharmacy_orders;
create policy po_all on pharmacy_orders for all to authenticated
  using (patient_id = auth.uid() or my_role() in ('pharmacy','admin'))
  with check (patient_id = auth.uid() or my_role() in ('pharmacy','doctor','admin'));
drop policy if exists lo_all on lab_orders;
create policy lo_all on lab_orders for all to authenticated
  using (patient_id = auth.uid() or my_role() in ('lab','admin'))
  with check (patient_id = auth.uid() or my_role() in ('lab','doctor','admin'));

-- referrals: bpo / dist / gov / admin
drop policy if exists ref_all on referrals;
create policy ref_all on referrals for all to authenticated
  using (my_role() in ('bpo','dist_hospital','gov','admin','phc'))
  with check (my_role() in ('bpo','dist_hospital','admin'));

-- notifications: recipient or role target
drop policy if exists notif_sel on notifications;
create policy notif_sel on notifications for select to authenticated
  using (recipient_id = auth.uid() or role_target = my_role() or my_role() = 'admin');
drop policy if exists notif_upd on notifications;
create policy notif_upd on notifications for update to authenticated
  using (recipient_id = auth.uid() or role_target = my_role()) with check (true);

-- realtime
alter publication supabase_realtime add table notifications;
