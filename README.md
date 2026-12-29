# LeadHunter — Sistema de Prospección y Mini-CRM para Agencias Web

**LeadHunter** es una aplicación web full-stack (Next.js + React + TypeScript + Tailwind CSS + Supabase) diseñada para agencias de desarrollo web que buscan captar clientes locales de forma sistemática.

## Qué hace el sistema
1. **Captación Inteligente (Hunter):** Busca negocios por **Rubro + Ciudad + País** usando **Google Places API (New)** o el **Modo Demo** incluido.
2. **Deduplicación Automática:** Evita guardar o contactar dos veces al mismo negocio (valida `place_id` y teléfono normalizado).
3. **Auditoría Web Real:** No solo detecta `Sin Web (0%)`; identifica negocios que usan **Solo Redes / Linktree / WhatsApp** en lugar de una web propia, y audita webs existentes buscando **caídas HTTP, falta de SSL (HTTPS) y falta de adaptación móvil (`viewport`)**.
4. **Enriquecimiento (WhatsApp + Email):**
   - Normaliza teléfonos a formato internacional listo para `wa.me/` (incluyendo la regla `+54 9` para móviles de Argentina).
   - Extrae emails comerciales públicos desde `mailto:`, HTML, páginas `/contacto` y bio-links, filtrando falsos positivos.
5. **Lead Scoring (0–100):** Prioriza negocios que *necesitan una web* y *tienen clientes reales* (buena calificación y reseñas en Google + canales de contacto).
6. **Mini-CRM Kanban + Ficha del Lead:** Gestión visual con Drag & Drop (`Nuevo → Calificado → Contactado → Respondió → Propuesta → Ganado → Descartado`), notas comerciales y edición manual.
7. **Outreach 1-Click + Exportación CSV:** Plantillas personalizables con variables (`{{nombre}}`, `{{rubro}}`, `{{ciudad}}`, `{{diagnostico}}`), apertura directa de WhatsApp/Email con registro automático en el historial y descarga a CSV compatible con Excel.

---

## Requisitos
- **Node.js 20+**
- **pnpm** (`pnpm -v`)
- Proyecto en **Supabase** con la migración [supabase/migrations/0001_initial_schema.sql](./supabase/migrations/0001_initial_schema.sql) aplicada.

---

## Configuración (`.env.local`)
Copiá `.env.example` a `.env.local` y completá tus credenciales:

```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...

# Opcional: si queda vacío funciona el Modo Demo.
# Al pegar tu API Key de Google Cloud (Places API New), se habilita la búsqueda real.
GOOGLE_PLACES_API_KEY=

# Código de país por defecto para WhatsApp (54 = Argentina)
DEFAULT_COUNTRY_CODE=54
```

> **Seguridad:** Nunca subas `.env.local` a Git ni expongas `SUPABASE_SECRET_KEY` con prefijo `NEXT_PUBLIC_`. Todas las tablas en Supabase tienen **RLS habilitado** y las operaciones se ejecutan exclusivamente desde las API Routes del servidor.

---

## Comandos con `pnpm`

```bash
# Instalar dependencias
pnpm install

# Levantar servidor de desarrollo (http://localhost:3000)
pnpm dev

# Compilar para producción
pnpm run build

# Ejecutar versión de producción
pnpm start
```

---

## Activar Google Places API (Búsqueda Real)
1. En [Google Cloud Console](https://console.cloud.google.com/), creá un proyecto y activá **Facturación** (Google ofrece cupo gratuito mensual; configurá una alerta de presupuesto).
2. En **APIs y servicios → Biblioteca**, habilitá **Places API (New)**.
3. En **Credenciales**, creá una **Clave de API** y restringila únicamente a **Places API (New)**.
4. Pegala en `GOOGLE_PLACES_API_KEY=` dentro de `.env.local` y reiniciá `pnpm dev`.
