-- =====================================================================
-- Sahana Clinic — Queue Management System
-- Run this whole file once in: Supabase Dashboard → SQL Editor → New query
-- Safe to re-run (functions are replaced; tables are created if missing).
-- =====================================================================

-- ---------- TABLES ----------------------------------------------------

create table if not exists public.doctor_accounts (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null,
  email       text not null,
  created_at  timestamptz not null default now()
);

create table if not exists public.clinic_settings (
  id               int primary key default 1 check (id = 1),
  clinic_start     time not null default '09:00',
  daily_limit      int  not null default 40 check (daily_limit > 0),
  closed_weekdays  int[] not null default '{0}',          -- 0 = Sunday … 6 = Saturday
  advance_days     int  not null default 7 check (advance_days between 0 and 60),
  default_duration int  not null default 10 check (default_duration between 1 and 180),
  grace_minutes    int  not null default 5 check (grace_minutes between 1 and 60)
);
insert into public.clinic_settings (id) values (1) on conflict do nothing;

create sequence if not exists public.patient_code_seq start 1001;

create table if not exists public.patients (
  id          uuid primary key default gen_random_uuid(),
  patient_code text not null unique default ('SC-' || nextval('public.patient_code_seq')),
  full_name   text not null,
  age         int  not null check (age between 0 and 120),
  gender      text not null check (gender in ('Male','Female','Other')),
  mobile      text not null check (mobile ~ '^[6-9][0-9]{9}$'),
  address     text not null,
  email       text,
  created_at  timestamptz not null default now()
);
-- Duplicate protection: same mobile + same name = same patient
-- (a family can share one mobile number, each member has a different name).
create unique index if not exists patients_mobile_name_uniq
  on public.patients (mobile, lower(btrim(full_name)));
create index if not exists patients_mobile_idx on public.patients (mobile);

create table if not exists public.appointments (
  id               uuid primary key default gen_random_uuid(),
  patient_id       uuid not null references public.patients(id) on delete cascade,
  appointment_date date not null,
  token_no         int  not null,
  type             text not null default 'normal' check (type in ('normal','emergency')),
  status           text not null default 'waiting'
                   check (status in ('waiting','emergency_pending','called','consulting','completed','cancelled','no_show','rejected')),
  urgency          text check (urgency in ('critical','urgent','standard')),
  complaint        text,
  notes            text,
  duration_min     int  not null default 10 check (duration_min between 1 and 180),
  sort_order       double precision not null,
  called_at        timestamptz,
  started_at       timestamptz,
  completed_at     timestamptz,
  cancelled_at     timestamptz,
  cancelled_by     text,
  created_at       timestamptz not null default now(),
  unique (appointment_date, token_no)
);
create index if not exists appointments_date_status_idx on public.appointments (appointment_date, status);
-- one active booking per patient, per day, per type
create unique index if not exists appointments_one_active_per_patient
  on public.appointments (patient_id, appointment_date, type)
  where status in ('waiting','emergency_pending','called','consulting');
-- only one patient can be called / consulting at a time
create unique index if not exists appointments_one_serving_per_day
  on public.appointments (appointment_date)
  where status in ('called','consulting');

-- Queue management: one row per day (token counter + pause flag)
create table if not exists public.queue_state (
  queue_date  date primary key,
  last_token  int  not null default 0,
  is_paused   boolean not null default false,
  updated_at  timestamptz not null default now()
);

-- ---------- HELPERS ---------------------------------------------------

create or replace function public.clinic_today() returns date
language sql stable as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

create or replace function public.norm_mobile(p text) returns text
language sql immutable as $$ select right(regexp_replace(coalesce(p,''), '\D', '', 'g'), 10) $$;

create or replace function public.is_doctor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.doctor_accounts where id = auth.uid())
$$;

create or replace function public._assert_doctor() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_doctor() then
    raise exception 'Not authorised';
  end if;
end $$;

-- ---------- ROW LEVEL SECURITY ---------------------------------------
-- Patients (not logged in) never touch tables directly: they only use the
-- RPC functions below, which verify token + mobile number.
-- The doctor (logged in AND listed in doctor_accounts) can read/write all.

alter table public.doctor_accounts enable row level security;
alter table public.clinic_settings enable row level security;
alter table public.patients        enable row level security;
alter table public.appointments    enable row level security;
alter table public.queue_state     enable row level security;

drop policy if exists "doctor reads own account" on public.doctor_accounts;
create policy "doctor reads own account" on public.doctor_accounts
  for select to authenticated using (id = auth.uid());

drop policy if exists "doctor manages settings" on public.clinic_settings;
create policy "doctor manages settings" on public.clinic_settings
  for all to authenticated using (public.is_doctor()) with check (public.is_doctor());

drop policy if exists "doctor manages patients" on public.patients;
create policy "doctor manages patients" on public.patients
  for all to authenticated using (public.is_doctor()) with check (public.is_doctor());

drop policy if exists "doctor manages appointments" on public.appointments;
create policy "doctor manages appointments" on public.appointments
  for all to authenticated using (public.is_doctor()) with check (public.is_doctor());

drop policy if exists "doctor manages queue" on public.queue_state;
create policy "doctor manages queue" on public.queue_state
  for all to authenticated using (public.is_doctor()) with check (public.is_doctor());

-- ---------- QUEUE ESTIMATES ------------------------------------------
-- For every waiting appointment on a date: patients ahead, estimated wait
-- and estimated consultation time. Based on:
--   * time left for the patient being served now
--   * the individual duration of every waiting patient ahead
--   * cancelled / no-show / completed patients are ignored automatically

create or replace function public.queue_eta(p_date date)
returns table (appointment_id uuid, ahead int, wait_min int, est_time timestamptz)
language sql stable security definer set search_path = public as $$
  with s as (select clinic_start from public.clinic_settings where id = 1),
  cur as (
    select count(*)::int as n,
           coalesce(sum(greatest(duration_min - extract(epoch from (now() - coalesce(started_at, called_at))) / 60.0, 0)), 0)::double precision as remaining
    from public.appointments
    where appointment_date = p_date and status in ('called','consulting')
  ),
  base as (
    select greatest(now(), ((p_date + s.clinic_start) at time zone 'Asia/Kolkata')) as t from s
  ),
  q as (
    select a.id,
           (row_number() over (order by a.sort_order, a.token_no) - 1)::int as pos,
           coalesce(sum(a.duration_min) over (order by a.sort_order, a.token_no
                    rows between unbounded preceding and 1 preceding), 0)::double precision as cum_before
    from public.appointments a
    where a.appointment_date = p_date and a.status = 'waiting'
  )
  select q.id,
         q.pos + cur.n,
         case when p_date = public.clinic_today()
              then greatest(ceil(extract(epoch from (base.t + interval '1 minute' * (cur.remaining + q.cum_before) - now())) / 60.0), 0)::int
              else q.cum_before::int end,
         base.t + interval '1 minute' * (cur.remaining + q.cum_before)
  from q cross join cur cross join base
$$;

create or replace function public._appt_json(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'token_no', a.token_no,
    'date', a.appointment_date,
    'status', a.status,
    'type', a.type,
    'urgency', a.urgency,
    'patient_name', p.full_name,
    'patient_code', p.patient_code,
    'complaint', a.complaint,
    'duration_min', a.duration_min,
    'ahead', e.ahead,
    'wait_min', e.wait_min,
    'est_time', e.est_time,
    'called_at', a.called_at,
    'grace_minutes', cs.grace_minutes,
    'clinic_start', cs.clinic_start,
    'current_token', (select c.token_no from public.appointments c
                      where c.appointment_date = a.appointment_date and c.status in ('called','consulting') limit 1),
    'is_paused', coalesce((select qs.is_paused from public.queue_state qs where qs.queue_date = a.appointment_date), false)
  )
  from public.appointments a
  join public.patients p on p.id = a.patient_id
  cross join public.clinic_settings cs
  left join lateral public.queue_eta(a.appointment_date) e on e.appointment_id = a.id
  where a.id = p_id and cs.id = 1
$$;

-- Calls the next waiting patient (lowest sort_order) if nobody is being served
-- and the queue is not paused. Starts the grace-period clock (called_at).
create or replace function public._call_next(p_date date) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if coalesce((select is_paused from public.queue_state where queue_date = p_date), false) then return null; end if;
  if exists (select 1 from public.appointments where appointment_date = p_date and status in ('called','consulting')) then return null; end if;
  select id into v_id from public.appointments
   where appointment_date = p_date and status = 'waiting'
   order by sort_order, token_no limit 1 for update skip locked;
  if v_id is null then return null; end if;
  update public.appointments set status = 'called', called_at = now(), started_at = null where id = v_id;
  return v_id;
end $$;

-- ---------- PATIENT-FACING FUNCTIONS (callable without login) ---------

create or replace function public.public_info() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare cs public.clinic_settings; v_today date := public.clinic_today(); v_dates jsonb;
begin
  select * into cs from public.clinic_settings where id = 1;
  select coalesce(jsonb_agg(jsonb_build_object('date', d, 'remaining', greatest(cs.daily_limit - coalesce(b.n, 0), 0)) order by d), '[]'::jsonb)
    into v_dates
    from generate_series(v_today, v_today + cs.advance_days, interval '1 day') g(d0)
    cross join lateral (select d0::date as d) x
    left join lateral (select count(*)::int as n from public.appointments a
                       where a.appointment_date = x.d and a.status not in ('cancelled','rejected')) b on true
   where not (extract(dow from x.d)::int = any (cs.closed_weekdays))
     and coalesce(b.n, 0) < cs.daily_limit;
  return jsonb_build_object(
    'today', v_today,
    'clinic_start', cs.clinic_start,
    'closed_weekdays', cs.closed_weekdays,
    'grace_minutes', cs.grace_minutes,
    'available_dates', v_dates,
    'is_paused', coalesce((select is_paused from public.queue_state where queue_date = v_today), false),
    'current_token', (select token_no from public.appointments where appointment_date = v_today and status in ('called','consulting') limit 1),
    'waiting_count', (select count(*) from public.appointments where appointment_date = v_today and status = 'waiting')
  );
end $$;

create or replace function public.register_patient(
  p_name text, p_age int, p_gender text, p_mobile text, p_address text, p_email text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_mobile text := public.norm_mobile(p_mobile);
  v_name   text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_email  text := nullif(btrim(coalesce(p_email, '')), '');
  r public.patients;
begin
  if length(v_name) < 2 then raise exception 'Please enter your full name'; end if;
  if p_age is null or p_age < 0 or p_age > 120 then raise exception 'Please enter a valid age'; end if;
  if p_gender is null or p_gender not in ('Male','Female','Other') then raise exception 'Please select your gender'; end if;
  if v_mobile !~ '^[6-9][0-9]{9}$' then raise exception 'Enter a valid 10-digit mobile number'; end if;
  if length(btrim(coalesce(p_address, ''))) < 3 then raise exception 'Please enter your address'; end if;
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Enter a valid email or leave it blank'; end if;

  select * into r from public.patients where mobile = v_mobile and lower(btrim(full_name)) = lower(v_name);
  if found then
    return jsonb_build_object('status', 'exists', 'patient_code', r.patient_code, 'full_name', r.full_name);
  end if;
  begin
    insert into public.patients (full_name, age, gender, mobile, address, email)
    values (v_name, p_age, p_gender, v_mobile, btrim(p_address), v_email) returning * into r;
  exception when unique_violation then
    select * into r from public.patients where mobile = v_mobile and lower(btrim(full_name)) = lower(v_name);
    return jsonb_build_object('status', 'exists', 'patient_code', r.patient_code, 'full_name', r.full_name);
  end;
  return jsonb_build_object('status', 'created', 'patient_code', r.patient_code, 'full_name', r.full_name);
end $$;

-- Lists records registered on a mobile number with MASKED names ("Ra** Ku***").
create or replace function public.lookup_patients(p_mobile text)
returns table (patient_code text, masked_name text)
language sql stable security definer set search_path = public as $$
  select p.patient_code,
         (select string_agg(left(w, 2) || repeat('*', greatest(length(w) - 2, 1)), ' ')
            from unnest(string_to_array(p.full_name, ' ')) as w)
    from public.patients p
   where p.mobile = public.norm_mobile(p_mobile)
   order by p.created_at
$$;

create or replace function public.book_appointment(
  p_patient_code text, p_mobile text, p_date date, p_type text, p_complaint text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  cs public.clinic_settings; pt public.patients;
  v_today date := public.clinic_today(); v_date date; v_token int; v_id uuid; v_count int;
  v_complaint text := nullif(btrim(coalesce(p_complaint, '')), '');
begin
  select * into cs from public.clinic_settings where id = 1;
  select * into pt from public.patients
   where patient_code = upper(btrim(p_patient_code)) and mobile = public.norm_mobile(p_mobile);
  if not found then raise exception 'Patient record not found. Check your mobile number or register first'; end if;
  if p_type not in ('normal','emergency') then raise exception 'Invalid appointment type'; end if;

  if p_type = 'emergency' then
    v_date := v_today;
    if v_complaint is null or length(v_complaint) < 3 then raise exception 'Please describe the emergency'; end if;
  else
    v_date := p_date;
    if v_date is null or v_date < v_today or v_date > v_today + cs.advance_days then
      raise exception 'Please select an available date';
    end if;
    if extract(dow from v_date)::int = any (cs.closed_weekdays) then
      raise exception 'The clinic is closed on the selected date';
    end if;
    select count(*) into v_count from public.appointments
     where appointment_date = v_date and status not in ('cancelled','rejected');
    if v_count >= cs.daily_limit then raise exception 'All appointments for this date are booked'; end if;
  end if;

  -- atomic, gap-free token counter per day
  insert into public.queue_state (queue_date, last_token) values (v_date, 1)
  on conflict (queue_date) do update set last_token = public.queue_state.last_token + 1, updated_at = now()
  returning last_token into v_token;

  insert into public.appointments (patient_id, appointment_date, token_no, type, status, complaint, duration_min, sort_order)
  values (pt.id, v_date, v_token, p_type,
          case when p_type = 'emergency' then 'emergency_pending' else 'waiting' end,
          v_complaint, cs.default_duration, v_token)
  returning id into v_id;

  return public._appt_json(v_id);
exception when unique_violation then
  raise exception 'You already have an active % appointment on this date', p_type;
end $$;

create or replace function public._find_appt(p_token int, p_mobile text) returns uuid
language sql stable security definer set search_path = public as $$
  select a.id from public.appointments a
  join public.patients p on p.id = a.patient_id
  where a.token_no = p_token and p.mobile = public.norm_mobile(p_mobile)
  order by (a.status in ('waiting','emergency_pending','called','consulting')) desc, a.appointment_date desc
  limit 1
$$;

create or replace function public.track_appointment(p_token int, p_mobile text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_id uuid := public._find_appt(p_token, p_mobile);
begin
  if v_id is null then raise exception 'No appointment found for this token and mobile number'; end if;
  return public._appt_json(v_id);
end $$;

create or replace function public.cancel_appointment(p_token int, p_mobile text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := public._find_appt(p_token, p_mobile); a public.appointments;
begin
  if v_id is null then raise exception 'No appointment found for this token and mobile number'; end if;
  select * into a from public.appointments where id = v_id for update;
  if a.status not in ('waiting','emergency_pending','called') then
    raise exception 'This appointment cannot be cancelled (it is already %)', replace(a.status, '_', ' ');
  end if;
  update public.appointments
     set status = 'cancelled', cancelled_by = 'patient', cancelled_at = now()
   where id = v_id;
  if a.status = 'called' then perform public._call_next(a.appointment_date); end if;
  return public._appt_json(v_id);
end $$;

-- ---------- DOCTOR FUNCTIONS (login required) -------------------------

create or replace function public.doctor_eta(p_date date)
returns table (appointment_id uuid, ahead int, wait_min int, est_time timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._assert_doctor();
  return query select * from public.queue_eta(p_date);
end $$;

create or replace function public.doctor_call_next() returns uuid
language plpgsql security definer set search_path = public as $$
declare v_date date := public.clinic_today(); v_id uuid;
begin
  perform public._assert_doctor();
  if coalesce((select is_paused from public.queue_state where queue_date = v_date), false) then
    raise exception 'The queue is paused. Resume it to call the next patient';
  end if;
  if exists (select 1 from public.appointments where appointment_date = v_date and status in ('called','consulting')) then
    raise exception 'Finish the current consultation first';
  end if;
  v_id := public._call_next(v_date);
  if v_id is null then raise exception 'No patients are waiting'; end if;
  return v_id;
end $$;

create or replace function public.doctor_start_consultation(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._assert_doctor();
  update public.appointments set status = 'consulting', started_at = now()
   where id = p_id and status = 'called';
  if not found then raise exception 'Only a called patient can start consultation'; end if;
end $$;

create or replace function public.doctor_complete(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a public.appointments;
begin
  perform public._assert_doctor();
  select * into a from public.appointments where id = p_id for update;
  if not found or a.status not in ('called','consulting') then raise exception 'This patient is not being served right now'; end if;
  update public.appointments
     set status = 'completed', completed_at = now(), started_at = coalesce(started_at, now())
   where id = p_id;
  perform public._call_next(a.appointment_date);          -- automatic: move to next patient
end $$;

create or replace function public.doctor_no_show(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a public.appointments; g int;
begin
  perform public._assert_doctor();
  select grace_minutes into g from public.clinic_settings where id = 1;
  select * into a from public.appointments where id = p_id for update;
  if not found or a.status <> 'called' then raise exception 'Only a called patient can be marked as No-show'; end if;
  if now() < a.called_at + interval '1 minute' * g then
    raise exception 'Wait for the % minute grace period to finish', g;
  end if;
  update public.appointments set status = 'no_show' where id = p_id;
  perform public._call_next(a.appointment_date);          -- automatic: next eligible patient
end $$;

-- Patient arrived late: put them back at the FRONT of the waiting queue.
create or replace function public.doctor_override_no_show(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a public.appointments; v_so double precision;
begin
  perform public._assert_doctor();
  select * into a from public.appointments where id = p_id for update;
  if not found or a.status <> 'no_show' then raise exception 'This appointment is not marked as No-show'; end if;
  select coalesce(min(sort_order), a.sort_order + 1) - 1 into v_so
    from public.appointments where appointment_date = a.appointment_date and status = 'waiting';
  update public.appointments set status = 'waiting', sort_order = v_so, called_at = null, started_at = null where id = p_id;
  perform public._call_next(a.appointment_date);          -- if the doctor is free, call them now
end $$;

-- Emergency: the doctor decides the priority. Nothing moves until this runs.
--   critical = next patient · urgent = after the next patient · standard = end of queue
create or replace function public.doctor_accept_emergency(p_id uuid, p_urgency text, p_duration int default null) returns void
language plpgsql security definer set search_path = public as $$
declare a public.appointments; v_orders double precision[]; v_so double precision;
begin
  perform public._assert_doctor();
  if p_urgency not in ('critical','urgent','standard') then raise exception 'Choose an urgency level'; end if;
  select * into a from public.appointments where id = p_id and status = 'emergency_pending' for update;
  if not found then raise exception 'This emergency request is no longer pending'; end if;
  select array_agg(sort_order order by sort_order, token_no) into v_orders
    from public.appointments where appointment_date = a.appointment_date and status = 'waiting';
  if p_urgency = 'critical' then
    v_so := coalesce(v_orders[1], a.sort_order) - 1;
  elsif p_urgency = 'urgent' then
    v_so := case when v_orders[2] is not null then (v_orders[1] + v_orders[2]) / 2
                 when v_orders[1] is not null then v_orders[1] + 0.5
                 else a.sort_order end;
  else
    v_so := coalesce(v_orders[array_length(v_orders, 1)] + 0.5, a.sort_order);
  end if;
  update public.appointments
     set status = 'waiting', urgency = p_urgency, sort_order = v_so, duration_min = coalesce(p_duration, duration_min)
   where id = p_id;
end $$;

create or replace function public.doctor_reject_emergency(p_id uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._assert_doctor();
  update public.appointments set status = 'rejected', notes = coalesce(nullif(btrim(p_note), ''), notes)
   where id = p_id and status = 'emergency_pending';
  if not found then raise exception 'This emergency request is no longer pending'; end if;
end $$;

-- Manual status correction (also used by the Edit dialog).
create or replace function public.doctor_set_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare a public.appointments;
begin
  perform public._assert_doctor();
  if p_status not in ('waiting','called','consulting','completed','cancelled','no_show') then raise exception 'Invalid status'; end if;
  select * into a from public.appointments where id = p_id for update;
  if not found then raise exception 'Appointment not found'; end if;
  if a.status = p_status then return; end if;
  update public.appointments set
    status       = p_status,
    called_at    = case when p_status = 'called' then now() when p_status = 'waiting' then null else called_at end,
    started_at   = case when p_status = 'consulting' then now() when p_status in ('waiting','called') then null else started_at end,
    completed_at = case when p_status = 'completed' then now() else null end,
    cancelled_at = case when p_status = 'cancelled' then now() else null end,
    cancelled_by = case when p_status = 'cancelled' then 'doctor' else null end
  where id = p_id;
  if a.status in ('called','consulting') and p_status in ('completed','cancelled','no_show') then
    perform public._call_next(a.appointment_date);
  end if;
exception when unique_violation then
  raise exception 'Another patient is already being served, or this patient already has an active booking';
end $$;

create or replace function public.doctor_set_paused(p_paused boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public._assert_doctor();
  insert into public.queue_state (queue_date, is_paused) values (public.clinic_today(), p_paused)
  on conflict (queue_date) do update set is_paused = excluded.is_paused, updated_at = now();
end $$;

-- ---------- PERMISSIONS ----------------------------------------------

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.public_info()                                   to anon, authenticated;
grant execute on function public.register_patient(text,int,text,text,text,text)  to anon, authenticated;
grant execute on function public.lookup_patients(text)                           to anon, authenticated;
grant execute on function public.book_appointment(text,text,date,text,text)      to anon, authenticated;
grant execute on function public.track_appointment(int,text)                     to anon, authenticated;
grant execute on function public.cancel_appointment(int,text)                    to anon, authenticated;
grant execute on function public.is_doctor()                                     to authenticated;
grant execute on function public.doctor_eta(date)                                to authenticated;
grant execute on function public.doctor_call_next()                              to authenticated;
grant execute on function public.doctor_start_consultation(uuid)                 to authenticated;
grant execute on function public.doctor_complete(uuid)                           to authenticated;
grant execute on function public.doctor_no_show(uuid)                            to authenticated;
grant execute on function public.doctor_override_no_show(uuid)                   to authenticated;
grant execute on function public.doctor_accept_emergency(uuid,text,int)          to authenticated;
grant execute on function public.doctor_reject_emergency(uuid,text)              to authenticated;
grant execute on function public.doctor_set_status(uuid,text)                    to authenticated;
grant execute on function public.doctor_set_paused(boolean)                      to authenticated;

-- ---------- REALTIME (doctor dashboard live updates) ------------------

do $$
begin
  begin alter publication supabase_realtime add table public.appointments; exception when others then null; end;
  begin alter publication supabase_realtime add table public.queue_state;   exception when others then null; end;
  begin alter publication supabase_realtime add table public.patients;     exception when others then null; end;
end $$;
