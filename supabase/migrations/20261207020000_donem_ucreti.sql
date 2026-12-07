-- 24 ders ücreti dönemde tutulur; öğrencide yalnızca elle düzeltilmiş aidat saklanır.
-- Supabase Dashboard > SQL Editor'a yapıştırıp çalıştırın. Tekrar çalıştırmak güvenlidir.
-- Önce 20261207010000_kayit_donemi.sql çalıştırılmış olmalı.

-- Dönemin 24 ders ücreti (panelden düzenlenir)
alter table fee_periods add column if not exists fee numeric not null default 60000 check (fee >= 0);

-- Öğrencinin başladığı dönem için elle girilen aidat; boşsa otomatik hesaplanır.
alter table students add column if not exists fee_override numeric check (fee_override >= 0);

-- Eski öğrenci başı aylık aidat artık kullanılmıyor; yeni kayıtlar boş geçebilsin.
alter table students alter column monthly_fee set default 0;
