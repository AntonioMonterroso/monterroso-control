-- Cobro por sucursal: el trabajo guarda cuántas sucursales tiene el cliente y cuánto cuesta cada una.
-- La inscripción y la mensualidad de World (setup_fee y monthly_fee) siguen siendo el total:
-- Control las calcula (sucursales × precio) al guardar, así cobros, World y recordatorios no cambian.
-- sucursales vacío = el trabajo no cobra por sucursal (todos los que ya existen).
-- Se puede volver a correr sin dañar nada.

alter table public.ctl_proyecto_extra
  add column if not exists sucursales smallint check (sucursales is null or sucursales between 1 and 200),
  add column if not exists sucursal_instalacion numeric(12, 2) check (sucursal_instalacion is null or sucursal_instalacion >= 0),
  add column if not exists sucursal_mensualidad numeric(12, 2) check (sucursal_mensualidad is null or sucursal_mensualidad >= 0),
  add column if not exists sucursales_nombres jsonb not null default '[]'::jsonb check (jsonb_typeof(sucursales_nombres) = 'array' and jsonb_array_length(sucursales_nombres) <= 200);
