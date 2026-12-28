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

-- Plantillas iniciales por defecto para la agencia
insert into public.templates (name, channel, subject, body, is_default)
values
  (
    'Primer Contacto — Sin Web (WhatsApp)',
    'WHATSAPP',
    null,
    'Hola {{nombre}}! Estuve buscando {{rubro}} en {{ciudad}} y vi que tienen muy buenas referencias en Google, pero noté que todavía no cuentan con una página web propia. Soy desarrollador web y ayudo a negocios como el suyo a captar más clientes online. ¿Te interesaría que te muestre una propuesta rápida sin compromiso?',
    true
  ),
  (
    'Primer Contacto — Solo Redes (WhatsApp)',
    'WHATSAPP',
    null,
    'Hola {{nombre}}! Vi el perfil de ustedes en Google Maps y noté que actualmente derivan a redes sociales en lugar de tener una web propia. Una web rápida optimizada para Google y WhatsApp suele duplicar las consultas de clientes nuevos. ¿Podemos charlar 5 minutos esta semana?',
    false
  ),
  (
    'Propuesta Inicial — Sin Web (Email)',
    'EMAIL',
    'Idea para potenciar {{nombre}} en Google',
    'Hola equipo de {{nombre}},\n\nEncontré su negocio buscando {{rubro}} en {{ciudad}} y me llamó la atención la buena reputación que tienen en Google Maps. Sin embargo, noté que actualmente {{diagnostico}}.\n\nEn nuestra agencia ayudamos a negocios locales a transformar búsquedas de Google en consultas directas por WhatsApp con sitios web rápidos y profesionales.\n\nSi les interesa, puedo prepararles un bosquejo gratuito de cómo se vería su web.\n\nSaludos!',
    true
  )
on conflict do nothing;
