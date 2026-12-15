-- Asistente de la página studiomonterroso.com.
-- La configuración y los prospectos se manejan desde Control (solo el dueño los ve).
-- La función «chat-web» es la única que escribe prospectos y uso, con la llave de servicio.

create table if not exists public.ctl_asistente_web (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  activo boolean not null default false,
  nombre text not null default 'Asistente Monterroso' check (char_length(nombre) between 1 and 60),
  bienvenida text not null default '¡Hola! Soy el asistente virtual de Monterroso Dev Studio. Hacemos sistemas a la medida para ordenar ventas, inventario y clientes. ¿Qué negocio tiene?' check (char_length(bienvenida) between 1 and 400),
  instrucciones text not null default '' check (char_length(instrucciones) <= 6000),
  preguntas text not null default E'¿Qué negocio tiene y en qué ciudad?\n¿Qué es lo que más le cuesta llevar en orden hoy?\n¿A qué WhatsApp o teléfono le puede escribir Antonio?' check (char_length(preguntas) <= 1500),
  tope_usd numeric(8, 2) not null default 5 check (tope_usd >= 0 and tope_usd <= 100),
  actualizado timestamptz not null default now()
);

create table if not exists public.ctl_prospectos_web (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  conversacion uuid not null,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  nombre text not null default '' check (char_length(nombre) <= 120),
  negocio text not null default '' check (char_length(negocio) <= 200),
  necesidad text not null default '' check (char_length(necesidad) <= 1000),
  contacto text not null default '' check (char_length(contacto) <= 200),
  resumen text not null default '' check (char_length(resumen) <= 1500),
  mensajes jsonb not null default '[]'::jsonb,
  estado text not null default 'nuevo' check (estado in ('nuevo', 'contactado', 'cliente', 'descartado')),
  nota text not null default '' check (char_length(nota) <= 1000),
  unique (owner, conversacion)
);

create index if not exists ctl_prospectos_web_owner_creado on public.ctl_prospectos_web (owner, creado desc);

create table if not exists public.ctl_chat_web_uso (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  creado timestamptz not null default now(),
  visitante text not null check (char_length(visitante) between 8 and 80),
  modelo text not null check (char_length(modelo) between 1 and 60),
  tokens_entrada integer not null default 0 check (tokens_entrada >= 0),
  tokens_salida integer not null default 0 check (tokens_salida >= 0),
  costo_usd numeric(10, 6) not null default 0 check (costo_usd >= 0)
);

create index if not exists ctl_chat_web_uso_owner_creado on public.ctl_chat_web_uso (owner, creado);
create index if not exists ctl_chat_web_uso_visitante_creado on public.ctl_chat_web_uso (visitante, creado);

alter table public.ctl_asistente_web enable row level security;
alter table public.ctl_prospectos_web enable row level security;
alter table public.ctl_chat_web_uso enable row level security;

drop policy if exists ctl_asistente_web_dueno on public.ctl_asistente_web;
create policy ctl_asistente_web_dueno on public.ctl_asistente_web for all to authenticated using (owner = auth.uid()) with check (owner = auth.uid());

drop policy if exists ctl_prospectos_web_ver on public.ctl_prospectos_web;
create policy ctl_prospectos_web_ver on public.ctl_prospectos_web for select to authenticated using (owner = auth.uid());
drop policy if exists ctl_prospectos_web_cambiar on public.ctl_prospectos_web;
create policy ctl_prospectos_web_cambiar on public.ctl_prospectos_web for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
drop policy if exists ctl_prospectos_web_borrar on public.ctl_prospectos_web;
create policy ctl_prospectos_web_borrar on public.ctl_prospectos_web for delete to authenticated using (owner = auth.uid());

drop policy if exists ctl_chat_web_uso_ver on public.ctl_chat_web_uso;
create policy ctl_chat_web_uso_ver on public.ctl_chat_web_uso for select to authenticated using (owner = auth.uid());

revoke all on public.ctl_asistente_web, public.ctl_prospectos_web, public.ctl_chat_web_uso from anon;
grant select, insert, update, delete on public.ctl_asistente_web to authenticated;
grant select, update, delete on public.ctl_prospectos_web to authenticated;
grant select on public.ctl_chat_web_uso to authenticated;
