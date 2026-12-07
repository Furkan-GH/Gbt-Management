-- 24 derslik kayıt dönemi ve öğrenci ders planı.
-- Supabase Dashboard > SQL Editor'a yapıştırıp çalıştırın. Tekrar çalıştırmak güvenlidir.

-- Kayıt dönemleri: en son başlayan aktif dönemdir.
create table if not exists fee_periods (
  id uuid primary key default gen_random_uuid(),
  start_date date not null unique,
  created_at timestamptz not null default now()
);

-- Öğrencinin ders planı
-- lesson_group: 1 = Salı-Perşembe, 2 = Çarşamba-Cuma, 3 = Cumartesi-Pazar
alter table students add column if not exists lesson_group smallint check (lesson_group in (1, 2, 3));
alter table students add column if not exists weekly_days smallint not null default 2 check (weekly_days in (1, 2));
alter table students add column if not exists single_day text
  check (single_day in ('Salı','Çarşamba','Perşembe','Cuma','Cumartesi','Pazar'));
alter table students add column if not exists first_lesson_date date;

-- Not: students.monthly_fee artık 24 derslik dönem aidatını tutar ve
-- fee_payments.period artık fee_periods.id değerini (metin olarak) tutar.

-- Erişim kuralları (RLS) — diğer tablolarla aynı.
alter table fee_periods enable row level security;
drop policy if exists gbt_uygulama_erisimi on fee_periods;
create policy gbt_uygulama_erisimi on fee_periods
  for all to anon, authenticated using (true) with check (true);
