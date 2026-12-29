<div align="center">
  <img src="./src/app/icon.svg" alt="LeadHunter Logo" width="72" height="72" />
  <h1>LeadHunter</h1>
  <p>
    <strong>Sistema de prospección, auditoría web y mini-CRM para agencias de desarrollo web.</strong><br />
    Detecta negocios sin sitio web, analiza presencia digital, extrae WhatsApp y correos, y gestiona tu pipeline comercial en un solo lugar.
  </p>

  <p>
    <img src="https://img.shields.io/badge/Next-%23000.svg?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/react-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB" alt="React 19" />
    <img src="https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Supabase-%233ECF8E.svg?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
    <img src="https://img.shields.io/badge/tailwindcss-%2338B2AC.svg?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/pnpm-%234a4a4a.svg?style=for-the-badge&logo=pnpm&logoColor=f69220" alt="pnpm" />
  </p>
</div>

---

## Galería

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./public/Screenshots/Screenshot_1.png" alt="Buscador y Tabla de Prospectos" width="100%" />
      <br />
      <sub><strong>Buscador & Tabla de Prospectos</strong> — Filtros avanzados, scoring y ordenamiento</sub>
    </td>
    <td width="50%" align="center">
      <img src="./public/Screenshots/Screenshot_3.png" alt="Pipeline Comercial Kanban" width="100%" />
      <br />
      <sub><strong>Pipeline Kanban (7 Etapas)</strong> — Gestión comercial full-width con Drag & Drop</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="./public/Screenshots/Screenshot_4.png" alt="Ficha del Prospecto y Mensaje Directo" width="100%" />
      <br />
      <sub><strong>Ficha & Mensaje Directo</strong> — WhatsApp/Email 1-Click, diagnóstico y notas</sub>
    </td>
    <td width="50%" align="center">
      <img src="./public/Screenshots/Screenshot_2.png" alt="Editor de Plantillas con Vista Previa" width="100%" />
      <br />
      <sub><strong>Editor de Plantillas</strong> — Variables dinámicas y vista previa en tiempo real</sub>
    </td>
  </tr>
</table>

---

## Qué resuelve LeadHunter

- **Captación por rubro y zona:** Busca negocios locales usando **Google Places API (New)** e incluye un **Modo Demo** para pruebas sin consumo de créditos.
- **Deduplicación automática:** Evita guardar o contactar dos veces al mismo negocio validando `place_id` y teléfono normalizado.
- **Auditoría de presencia digital:** Clasifica cada negocio en `Sin web`, `Solo redes` (Instagram, Facebook, Linktree, WhatsApp), `Web deficiente` (caída, sin HTTPS o sin adaptación móvil) o `Web activa`.
- **WhatsApp y extracción de correos:** Normaliza teléfonos a formato internacional listo para `wa.me/` (incluyendo regla `+54 9` para Argentina) y rastrea correos públicos desde `mailto:`, HTML y páginas `/contacto` filtrando falsos positivos.
- **Lead Scoring (0–100):** Prioriza negocios que necesitan web y tienen flujo real de clientes (calificación y cantidad de reseñas en Google Maps + canales de contacto).
- **Mini-CRM & Outreach 1-Click:** Tablero Kanban de 7 etapas con Drag & Drop, plantillas editables con variables (`{{nombre}}`, `{{rubro}}`, `{{ciudad}}`, `{{diagnostico}}`), registro automático de contactos y exportación a **Excel nativo (`.xlsx`)** con formato profesional e hipervínculos.

---

## Stack Tecnológico

| Capa | Tecnología |
| :--- | :--- |
| **Framework Full-Stack** | Next.js 15 (App Router) + React 19 + TypeScript |
| **Estilos & Animaciones** | Tailwind CSS v4 + Framer Motion + Lucide Icons |
| **Base de Datos** | Supabase (PostgreSQL con RLS habilitado) |
| **Auditoría & Scraping** | Cheerio + Fetch nativo con protección SSRF |
| **Captación de Leads** | Google Places API (New) + Proveedor Demo |
| **Exportación** | ExcelJS (`.xlsx` nativo con estilos y filtros) |
| **Validación** | Zod |

---

## Instalación Rápida

### Requisitos
- **Node.js 20+**
- **pnpm** (`corepack enable` o `npm i -g pnpm`)
- Un proyecto activo en **Supabase**

### 1. Clonar e instalar dependencias
```bash
git clone <url-del-repositorio>
cd LeadHunter
pnpm install
```

### 2. Configurar la base de datos en Supabase
Abrí el **SQL Editor** en tu proyecto de Supabase y ejecutá el contenido de:
```text
supabase/migrations/0001_initial_schema.sql
```
Esto crea las tablas `campaigns`, `leads`, `templates` y `outreach_logs`, índices, triggers, políticas RLS y 4 plantillas iniciales listas para usar.

### 3. Variables de entorno
Copiá `.env.example` a `.env.local` y completá tus claves:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...

# Google Places API (New) — Si queda vacío funciona en Modo Demo
GOOGLE_PLACES_API_KEY=

# Código de país por defecto para WhatsApp (54 = Argentina)
DEFAULT_COUNTRY_CODE=54

# URL de tu agencia para el crédito del footer
NEXT_PUBLIC_AGENCY_URL=https://waveframe.com.ar/
```

> **Seguridad:** Nunca subas `.env.local` a Git ni expongas `SUPABASE_SECRET_KEY` con el prefijo `NEXT_PUBLIC_`. Todas las operaciones de base de datos se ejecutan exclusivamente desde las API Routes del servidor.

### 4. Ejecutar en desarrollo
```bash
pnpm dev
```
Abrí [http://localhost:3000](http://localhost:3000) en tu navegador.

---

## Cómo activar Google Places API (Búsqueda Real)

1. Creá un proyecto en [Google Cloud Console](https://console.cloud.google.com/) y activá **Facturación** *(Google incluye cupo gratuito mensual; se recomienda configurar una alerta de presupuesto)*.
2. En **APIs y servicios → Biblioteca**, habilitá **Places API (New)**.
3. En **Credenciales**, generá una **Clave de API** y restringila únicamente a **Places API (New)**.
4. Pegá la clave en `GOOGLE_PLACES_API_KEY=` dentro de `.env.local` y reiniciá `pnpm dev`.

---

## Estructura del Proyecto

```text
src/
├── app/
│   ├── api/
│   │   ├── campaigns/        # Historial de búsquedas
│   │   ├── health/           # Verificación de conexión a Supabase
│   │   ├── hunt/             # Motor de captación y deduplicación
│   │   ├── leads/            # CRUD, auditoría web, outreach, limpieza demo y export Excel
│   │   └── templates/        # Gestión de plantillas WhatsApp/Email
│   ├── icon.svg              # Favicon vectorial de LeadHunter
│   ├── layout.tsx            # Tipografía (Plus Jakarta Sans + JetBrains Mono) y layout base
│   └── page.tsx              # Entry point
├── components/
│   ├── CustomSelect.tsx      # Desplegable estilizado con Framer Motion
│   ├── HunterWorkspace.tsx   # Workspace principal, KPIs, buscador y tabla ordenable
│   ├── LeadDetailDrawer.tsx  # Panel lateral de contacto 1-Click, diagnóstico y edición
│   ├── LeadHunterLogo.tsx    # Isotipo SVG original
│   ├── LeadKanban.tsx        # Tablero Kanban de 7 etapas con Drag & Drop
│   └── TemplatesModal.tsx    # Editor Master-Detail de plantillas con vista previa
└── lib/
    ├── crm/                  # Etapas CRM y metadatos de estado web
    ├── hunter/               # Auditor web, normalizador WhatsApp, scoring y proveedores
    ├── outreach/             # Interpolación de variables y links wa.me / mailto
    └── supabase/             # Clientes Supabase (servidor y navegador)
```

---

<div align="center">
  <sub>Desarrollado por <a href="https://waveframe.com.ar/"><strong>WaveFrame Studio</strong></a></sub>
</div>
