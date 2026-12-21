-- Números de reporte únicos y sin repetir.
-- REVISAR ANTES DE APLICAR: confirmar en Supabase que service_reports.report_no
-- existe y no tiene duplicados. Esta migración NO se ha aplicado todavía.

-- 1) Ningún número puede repetirse en la tabla.
--    Si falla por duplicados existentes, corrígelos primero.
alter table public.service_reports
  add constraint service_reports_report_no_key unique (report_no);

-- 2) Secuencia para reservar números en el servidor.
create sequence if not exists public.report_no_seq start with 270001;

-- Arranca después del mayor número existente. Solo si la secuencia no se ha usado.
do $$
declare m bigint;
begin
  if not (select is_called from public.report_no_seq) then
    select coalesce(max(report_no::bigint), 270000) into m
      from public.service_reports
      where report_no ~ '^[0-9]+$';
    perform setval('public.report_no_seq', m + 1, false);
  end if;
end $$;

-- 3) Función que reserva un bloque de números para un equipo autenticado.
create or replace function public.reserve_report_nos(n int)
returns text[]
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'no autenticado';
  end if;
  if n < 1 or n > 50 then
    raise exception 'cantidad fuera de rango (1-50)';
  end if;
  return array(select nextval('public.report_no_seq')::text from generate_series(1, n));
end;
$$;

revoke all on function public.reserve_report_nos(int) from public;
grant execute on function public.reserve_report_nos(int) to authenticated;
