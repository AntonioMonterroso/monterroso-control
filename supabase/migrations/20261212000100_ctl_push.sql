-- Notificaciones en el iPhone y la Mac: los equipos donde activaste los recordatorios
-- y la cuenta de los recordatorios ya mandados (para no repetir el mismo día).
-- Se puede volver a correr sin dañar nada.

create table if not exists public.ctl_push_suscripciones (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  creado timestamptz not null default now(),
  endpoint text not null check (char_length(endpoint) between 20 and 1000 and endpoint like 'https://%'),
  p256dh text not null check (char_length(p256dh) between 80 and 120),
  auth text not null check (char_length(auth) between 16 and 40),
  equipo text check (equipo is null or char_length(equipo) <= 120),
  ultimo_envio timestamptz,
  fallos integer not null default 0 check (fallos >= 0),
  unique (owner, endpoint)
);

create table if not exists public.ctl_push_envios (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  creado timestamptz not null default now(),
  dia date not null,
  tipo text not null check (tipo in ('mensualidades')),
  titulo text not null default '' check (char_length(titulo) <= 200),
  cuerpo text not null default '' check (char_length(cuerpo) <= 2000),
  equipos integer not null default 0 check (equipos >= 0),
  unique (owner, dia, tipo)
);

create index if not exists ctl_push_envios_owner_dia on public.ctl_push_envios (owner, dia desc);

alter table public.ctl_push_suscripciones enable row level security;
drop policy if exists ctl_push_suscripciones_dueno on public.ctl_push_suscripciones;
create policy ctl_push_suscripciones_dueno on public.ctl_push_suscripciones for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
revoke all on public.ctl_push_suscripciones from anon;
grant select, insert, update, delete on public.ctl_push_suscripciones to authenticated;

-- Desde la página solo se leen los envíos; los anota la función con su llave de servidor.
alter table public.ctl_push_envios enable row level security;
drop policy if exists ctl_push_envios_dueno on public.ctl_push_envios;
create policy ctl_push_envios_dueno on public.ctl_push_envios for select to authenticated using (owner = auth.uid());
revoke all on public.ctl_push_envios from anon;
revoke all on public.ctl_push_envios from authenticated;
grant select on public.ctl_push_envios to authenticated;
