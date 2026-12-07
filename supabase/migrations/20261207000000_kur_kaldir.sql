-- Kur-kaldır görevlileri ve haftalık çetele.
-- Supabase Dashboard > SQL Editor'a yapıştırıp çalıştırın. Tekrar çalıştırmak güvenlidir.

-- Görevliler
create table if not exists setup_workers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null default '',
  daily_wage numeric not null default 0 check (daily_wage >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Bir görevlinin bir günde gelmesi. Yövmiye o günkü tutar olarak saklanır,
-- böylece görevlinin yövmiyesi sonradan değişse de eski günler etkilenmez.
create table if not exists setup_shifts (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references setup_workers(id) on delete cascade,
  work_date date not null,
  wage numeric not null default 0 check (wage >= 0),
  paid_at date,
  unique (worker_id, work_date)
);
create index if not exists setup_shifts_work_date_idx on setup_shifts(work_date);

-- Erişim kuralları (RLS) — diğer tablolarla aynı (bkz. uygulama_semasi.sql).
do $$
declare
  t text;
begin
  foreach t in array array['setup_workers','setup_shifts'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists gbt_uygulama_erisimi on %I', t);
    execute format(
      'create policy gbt_uygulama_erisimi on %I for all to anon, authenticated using (true) with check (true)',
      t
    );
  end loop;
end $$;
