# Sahana Clinic — Queue Management System

React + Tailwind CSS + Supabase. Patients register, book (normal / emergency), track the queue and cancel.
The doctor gets a secure, real-time dashboard.

## Setup (≈10 minutes)

1. **Create a Supabase project** at supabase.com → New project.
2. **Create the database:** Supabase → SQL Editor → New query → paste all of `supabase/schema.sql` → Run.
3. **Create the doctor login:** Authentication → Users → *Add user* (email + password, tick "Auto confirm").
4. **Make that user a doctor:** SQL Editor → run (change the email):
   ```sql
   insert into doctor_accounts (id, full_name, email)
   select id, 'Dr Vijay Prasad', email from auth.users where email = 'doctor@example.com';
   ```
5. **Lock sign-ups:** Authentication → Sign In / Providers → turn **off** "Allow new users to sign up".
6. **Get keys:** Project Settings → API → copy *Project URL* and *anon public* key.
7. **Run locally:**
   ```bash
   cp .env.example .env      # paste the two values
   npm install
   npm run dev
   ```

## Deploy on Render

1. Push this folder to a GitHub repository.
2. Render dashboard → **New → Blueprint** → pick the repo (it reads `render.yaml`).
3. Enter `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` when asked → **Apply**.

Manual alternative: New → Static Site · Build `npm install && npm run build` · Publish directory `dist` ·
add a Rewrite rule `/*` → `/index.html` · add the two env vars.
Env vars are read at build time — redeploy after changing them.

## How the queue works

| Event | What happens automatically |
|---|---|
| Normal booking | Token = next number of that day; added to queue in token order |
| Emergency booking | Status *Emergency — awaiting doctor*; **not** in the queue. Doctor picks Critical (next) / Urgent (after next) / Standard (end) |
| Doctor completes consultation | Next waiting patient is called; 5-minute grace period starts |
| Called patient doesn't arrive | After the grace period the doctor can mark No-show; the next patient is called |
| Late patient arrives | Doctor clicks *Patient arrived — restore* → back at the front of the queue |
| Patient cancels (token + mobile) | Removed from queue; everyone behind moves up; waits recalculated |
| Pause queue | No automatic calling until resumed |

Estimated wait = time left for the current patient + each waiting patient's own duration ahead
(change durations per patient with the − / + buttons). Cancelled, completed and no-show patients are ignored.

## Security

- Row Level Security is ON for every table. Visitors cannot read any table directly.
- Patients use only database functions that verify **token + registered mobile number**.
- Booking lookup shows masked names only (e.g. `As** Ra*`).
- Doctor functions and tables need a login **and** a row in `doctor_accounts`.
- For a busy public site, consider adding rate limiting / CAPTCHA (Supabase → Auth → Attack Protection).

## Customise

- Clinic name, doctor, phone, address, services → `src/config.js`
- Opening time, daily limit, closed days, default duration, grace period → Doctor dashboard → Settings
- Times use India time (Asia/Kolkata).
