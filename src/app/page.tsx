import { Target, Database, CheckCircle2, Sparkles } from "lucide-react";

export default function HomePage() {
  const hasSupabase = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const hasGooglePlaces = Boolean(process.env.GOOGLE_PLACES_API_KEY);

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
      <div className="mb-8 inline-flex w-fit items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
        <Sparkles className="h-3.5 w-3.5" />
        Fase 1 — Base del Sistema Lista
      </div>

      <h1 className="flex items-center gap-3 text-4xl font-bold tracking-tight text-white sm:text-5xl">
        <Target className="h-10 w-10 text-emerald-400" />
        LeadHunter
      </h1>

      <p className="mt-4 max-w-2xl text-lg text-zinc-400">
        Sistema de prospección y calificación de clientes para tu agencia de desarrollo web.
        Filtra negocios sin sitio web, audita presencia digital, recolecta WhatsApp y Email,
        y gestiona tu pipeline comercial.
      </p>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
              <Database className="h-4 w-4 text-emerald-400" />
              Conexión Supabase
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                hasSupabase
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "bg-amber-500/15 text-amber-400"
              }`}
            >
              {hasSupabase ? "Configurado" : "Pendiente (.env.local)"}
            </span>
          </div>
          <p className="mt-2 text-xs text-zinc-400">
            Tablas: campaigns, leads, outreach_logs y templates con RLS habilitado.
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
              <CheckCircle2 className="h-4 w-4 text-sky-400" />
              Fuente de Leads
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                hasGooglePlaces
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "bg-sky-500/15 text-sky-400"
              }`}
            >
              {hasGooglePlaces ? "Google Places API" : "Modo Demo Activo"}
            </span>
          </div>
          <p className="mt-2 text-xs text-zinc-400">
            Listo para conectar Google Places API (New) o probar con el generador Demo.
          </p>
        </div>
      </div>
    </main>
  );
}
