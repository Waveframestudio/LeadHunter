-- LeadHunter: Esquema inicial en PostgreSQL (Supabase)
-- Buenas prácticas: UUID PKs, timestamptz, check constraints, índices en FKs y filtros, RLS habilitado.

-- 1. Campañas de búsqueda (Rubro + Ciudad + Radio)
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  niche text not null,
  city text not null,
  country_code text not null default '54',
  radius_meters integer not null default 5000 check (radius_meters > 0),
  source text not null default 'google_places' check (source in ('google_places', 'demo', 'manual')),
  total_found integer not null default 0,
  total_saved integer not null default 0,
  created_at timestamptz not null default now()
);

-- 2. Leads captados y calificados
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references public.campaigns(id) on delete set null,
  place_id text,
  business_name text not null,
  niche text,
  address text,
  city text,
  phone_raw text,
  normalized_phone text,
  has_whatsapp boolean not null default false,
  email text,
  email_source text,
  website_url text,
  website_status text not null default 'PENDING' check (
    website_status in ('PENDING', 'NO_WEBSITE', 'SOCIAL_ONLY', 'BROKEN_OR_OUTDATED', 'VALID_WEBSITE')
  ),
  audit_notes text,
  has_ssl boolean,
  is_mobile_friendly boolean,
  http_status integer,
  google_rating numeric(2,1),
  google_reviews_count integer not null default 0,
  google_maps_url text,
  lead_score integer not null default 0 check (lead_score >= 0 and lead_score <= 100),
  crm_status text not null default 'NEW' check (
    crm_status in ('NEW', 'QUALIFIED', 'CONTACTED', 'REPLIED', 'PROPOSAL', 'WON', 'DISCARDED')
  ),
  notes text,
  last_contacted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Deduplicación por place_id (cuando existe)
create unique index if not exists idx_leads_place_id_unique
  on public.leads (place_id)
  where place_id is not null;

-- Índices para filtros rápidos y dashboard
create index if not exists idx_leads_campaign_id on public.leads (campaign_id);
create index if not exists idx_leads_website_status on public.leads (website_status);
create index if not exists idx_leads_crm_status on public.leads (crm_status);
create index if not exists idx_leads_lead_score_desc on public.leads (lead_score desc);
create index if not exists idx_leads_normalized_phone on public.leads (normalized_phone) where normalized_phone is not null;

-- 3. Plantillas de Outreach (WhatsApp y Email)
create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  channel text not null check (channel in ('WHATSAPP', 'EMAIL')),
  subject text,
  body text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Historial de contactos (Outreach Logs)
create table if not exists public.outreach_logs (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  template_id uuid references public.templates(id) on delete set null,
  channel text not null check (channel in ('WHATSAPP', 'EMAIL', 'CALL', 'NOTE')),
  message_sent text,
  created_at timestamptz not null default now()
);

create index if not exists idx_outreach_logs_lead_id on public.outreach_logs (lead_id);
create index if not exists idx_outreach_logs_created_at on public.outreach_logs (created_at desc);

-- Trigger para actualizar updated_at automáticamente
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_leads_updated_at on public.leads;
create trigger trg_leads_updated_at
  before update on public.leads
  for each row execute function public.set_updated_at();

drop trigger if exists trg_templates_updated_at on public.templates;
create trigger trg_templates_updated_at
  before update on public.templates
  for each row execute function public.set_updated_at();

-- Habilitar Row Level Security (RLS) en todas las tablas expuestas en public
-- Por defecto, sin políticas para anon, ningún cliente público puede leer/escribir directamente.
-- Las API Routes de Next.js usan la secret key en el servidor de forma segura.
alter table public.campaigns enable row level security;
alter table public.leads enable row level security;
alter table public.templates enable row level security;
alter table public.outreach_logs enable row level security;

-- Plantillas iniciales de alto rendimiento para la agencia
insert into public.templates (name, channel, subject, body, is_default)
values
  (
    'Primer contacto — Sin web',
    'WHATSAPP',
    null,
    E'Hola {{nombre}}, ¿cómo andan?\n\nEstaba viendo negocios de {{rubro}} en {{ciudad}} por Google Maps y me llamó la atención la buena puntuación que tienen, pero vi que todavía no tienen web propia para recibir consultas desde Google.\n\nSi les sirve, les puedo armar una muestra rápida sin costo de cómo quedaría la página de {{nombre}} conectada directo a su WhatsApp. ¿Les interesa que se las pase?',
    true
  ),
  (
    'Primer contacto — Solo redes',
    'WHATSAPP',
    null,
    E'Hola {{nombre}}, ¿todo bien?\n\nVi el perfil de ustedes en Google Maps y noté que hoy mandan a la gente directo a redes sociales. Mucha gente que busca {{rubro}} en {{ciudad}} no usa redes o prefiere ver servicios y precios rápido antes de escribir.\n\nEn WaveFrame armamos webs rápidas pensadas justamente para convertir esas búsquedas en mensajes de WhatsApp. ¿Tienen 2 minutos esta semana para que les muestre un ejemplo de su rubro?',
    false
  ),
  (
    'Seguimiento 48hs (corto)',
    'WHATSAPP',
    null,
    E'Hola {{nombre}}, ¿cómo va? Te escribo cortito por si se perdió el mensaje anterior.\n\n¿Pudieron evaluar la idea de tener una web propia para {{nombre}}? Si ahora no es prioridad no pasa nada, me avisan y no molesto. ¡Saludos!',
    false
  ),
  (
    'Propuesta con muestra inicial',
    'EMAIL',
    'Consulta rápida sobre {{nombre}} en Google',
    E'Hola equipo de {{nombre}},\n\nEstuve revisando referentes de {{rubro}} en {{ciudad}} y vi que tienen muy buenas reseñas en Google Maps, pero noté que {{diagnostico}}.\n\nHoy gran parte de los clientes buscan en Google antes de decidir a quién escribirle, y tener una web clara con botón directo a WhatsApp suele marcar la diferencia frente a la competencia local.\n\nSi les parece bien, puedo prepararles un boceto inicial pensado específicamente para {{nombre}} para que vean cómo quedaría, sin compromiso.\n\n¿Me confirman si les gustaría verlo?\n\nUn saludo,\nWaveFrame Studio',
    true
  )
on conflict do nothing;
