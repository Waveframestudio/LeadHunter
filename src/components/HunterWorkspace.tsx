"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Target,
  Search,
  Loader2,
  Globe,
  MessageCircle,
  Mail,
  Star,
  MapPin,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  History,
  RefreshCw,
} from "lucide-react";
import type { Campaign, Lead, WebsiteStatus } from "@/types/lead";

interface Props {
  hasGooglePlacesKey: boolean;
  defaultCountryCode: string;
}

const WEBSITE_STATUS_META: Record<
  WebsiteStatus,
  { label: string; badgeClass: string }
> = {
  NO_WEBSITE: {
    label: "Sin Web",
    badgeClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  },
  SOCIAL_ONLY: {
    label: "Solo Redes",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  BROKEN_OR_OUTDATED: {
    label: "Web Deficiente",
    badgeClass: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  },
  PENDING: {
    label: "Por Auditar",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
  VALID_WEBSITE: {
    label: "Web OK",
    badgeClass: "bg-zinc-700/40 text-zinc-400 border-zinc-700",
  },
};

export function HunterWorkspace({
  hasGooglePlacesKey,
  defaultCountryCode,
}: Props) {
  const [niche, setNiche] = useState("Odontólogos");
  const [city, setCity] = useState("Córdoba");
  const [countryCode, setCountryCode] = useState(defaultCountryCode);
  const [maxResults, setMaxResults] = useState(10);
  const [mode, setMode] = useState<"auto" | "demo">(
    hasGooglePlacesKey ? "auto" : "demo"
  );

  const [isHunting, setIsHunting] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastHuntStats, setLastHuntStats] = useState<{
    sourceUsed: string;
    totalFound: number;
    totalSaved: number;
    duplicatesSkipped: number;
  } | null>(null);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [websiteFilter, setWebsiteFilter] = useState<string>("ALL");

  const fetchWorkspaceData = useCallback(async () => {
    setIsLoadingData(true);
    try {
      const params = new URLSearchParams();
      if (websiteFilter !== "ALL") {
        params.set("websiteStatus", websiteFilter);
      }

      const [leadsRes, campaignsRes] = await Promise.all([
        fetch(`/api/leads?${params.toString()}`),
        fetch("/api/campaigns"),
      ]);

      const leadsJson = await leadsRes.json();
      const campaignsJson = await campaignsRes.json();

      if (leadsRes.ok) setLeads(leadsJson.leads ?? []);
      if (campaignsRes.ok) setCampaigns(campaignsJson.campaigns ?? []);
    } catch {
      setErrorMsg("No se pudieron cargar los datos desde Supabase.");
    } finally {
      setIsLoadingData(false);
    }
  }, [websiteFilter]);

  useEffect(() => {
    fetchWorkspaceData();
  }, [fetchWorkspaceData]);

  async function handleHunt(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLastHuntStats(null);
    setIsHunting(true);

    try {
      const res = await fetch("/api/hunt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          niche,
          city,
          countryCode,
          maxResults,
          mode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Error al ejecutar la búsqueda.");
        return;
      }

      setLastHuntStats(data.stats);
      await fetchWorkspaceData();
    } catch {
      setErrorMsg("Error de red al ejecutar la búsqueda.");
    } finally {
      setIsHunting(false);
    }
  }

  const noWebsiteCount = leads.filter(
    (l) => l.website_status === "NO_WEBSITE" || l.website_status === "SOCIAL_ONLY"
  ).length;
  const whatsappCount = leads.filter((l) => l.has_whatsapp).length;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Top Navbar */}
      <header className="border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 ring-1 ring-emerald-500/30">
              <Target className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                LeadHunter
              </h1>
              <p className="text-xs text-zinc-400">
                Prospección de clientes para agencia web
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-medium text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Supabase Conectado
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium ${
                hasGooglePlacesKey
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : "border-sky-500/30 bg-sky-500/10 text-sky-300"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {hasGooglePlacesKey ? "Google Places API" : "Modo Demo Activo"}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        {/* KPIs rápidos */}
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
            <p className="text-xs font-medium text-zinc-400">Total Leads Captados</p>
            <p className="mt-1 text-2xl font-bold text-white">{leads.length}</p>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
            <p className="text-xs font-medium text-zinc-400">
              Oportunidades (Sin Web / Solo Redes)
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-400">
              {noWebsiteCount}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
            <p className="text-xs font-medium text-zinc-400">Con WhatsApp Listo</p>
            <p className="mt-1 text-2xl font-bold text-sky-400">{whatsappCount}</p>
          </div>
        </section>

        {/* Formulario Hunter */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">
                Nueva Búsqueda de Clientes (Hunter)
              </h2>
              <p className="text-xs text-zinc-400">
                Busca negocios por rubro y ciudad. El sistema deduplica automáticamente
                y clasifica su presencia web.
              </p>
            </div>
          </div>

          <form onSubmit={handleHunt} className="grid gap-4 md:grid-cols-12">
            <div className="md:col-span-4">
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Rubro / Nicho
              </label>
              <input
                type="text"
                required
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                placeholder="Ej: Odontólogos, Inmobiliarias, Estéticas"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Ciudad / Zona
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ej: Córdoba, Palermo, Rosario"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                País (WhatsApp)
              </label>
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="54">Argentina (+54)</option>
                <option value="52">México (+52)</option>
                <option value="34">España (+34)</option>
                <option value="57">Colombia (+57)</option>
                <option value="56">Chile (+56)</option>
                <option value="598">Uruguay (+598)</option>
                <option value="1">USA (+1)</option>
              </select>
            </div>

            <div className="md:col-span-1">
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Cant.
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={maxResults}
                onChange={(e) => setMaxResults(Number(e.target.value))}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="flex items-end md:col-span-2">
              <button
                type="submit"
                disabled={isHunting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-60"
              >
                {isHunting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Buscando...
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    Cazar Leads
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Selector de fuente */}
          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-zinc-400">
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="radio"
                name="huntMode"
                checked={mode === "demo"}
                onChange={() => setMode("demo")}
                className="accent-emerald-500"
              />
              Modo Demo (gratis, sin API Key)
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="radio"
                name="huntMode"
                checked={mode === "auto"}
                disabled={!hasGooglePlacesKey}
                onChange={() => setMode("auto")}
                className="accent-emerald-500"
              />
              Google Places API (Real){" "}
              {!hasGooglePlacesKey && (
                <span className="text-zinc-500">(pegá GOOGLE_PLACES_API_KEY)</span>
              )}
            </label>
          </div>

          {errorMsg && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {errorMsg}
            </div>
          )}

          {lastHuntStats && (
            <div className="mt-4 flex flex-wrap items-center gap-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Búsqueda completada ({lastHuntStats.sourceUsed === "demo" ? "Modo Demo" : "Google Places"}):
              </span>
              <strong>{lastHuntStats.totalFound} encontrados</strong>
              <span>•</span>
              <strong>{lastHuntStats.totalSaved} nuevos guardados</strong>
              <span>•</span>
              <span className="text-emerald-200/80">
                {lastHuntStats.duplicatesSkipped} duplicados omitidos
              </span>
            </div>
          )}
        </section>

        {/* Filtros + Tabla de Leads */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 p-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: "ALL", label: "Todos" },
                { key: "OPPORTUNITY", label: "🔥 Oportunidades (Sin Web / Redes)" },
                { key: "NO_WEBSITE", label: "Sin Web (0%)" },
                { key: "SOCIAL_ONLY", label: "Solo Redes" },
                { key: "BROKEN_OR_OUTDATED", label: "Web Deficiente" },
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => setWebsiteFilter(f.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    websiteFilter === f.key
                      ? "bg-emerald-500 text-zinc-950"
                      : "bg-zinc-800/80 text-zinc-300 hover:bg-zinc-800"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button
              onClick={fetchWorkspaceData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Actualizar
            </button>
          </div>

          {isLoadingData ? (
            <div className="flex items-center justify-center py-16 text-sm text-zinc-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Cargando leads desde Supabase...
            </div>
          ) : leads.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm font-medium text-zinc-300">
                Todavía no hay leads para este filtro.
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Ejecutá tu primera búsqueda arriba con &quot;Cazar Leads&quot;.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-800 bg-zinc-900/80 text-xs uppercase text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Negocio</th>
                    <th className="px-4 py-3">Estado Web</th>
                    <th className="px-4 py-3">Contacto</th>
                    <th className="px-4 py-3">Google</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {leads.map((lead) => {
                    const statusMeta = WEBSITE_STATUS_META[lead.website_status];
                    return (
                      <tr
                        key={lead.id}
                        className="transition hover:bg-zinc-800/30"
                      >
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex h-8 w-10 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                              lead.lead_score >= 75
                                ? "bg-emerald-500/20 text-emerald-400"
                                : lead.lead_score >= 50
                                  ? "bg-amber-500/20 text-amber-300"
                                  : "bg-zinc-800 text-zinc-400"
                            }`}
                          >
                            {lead.lead_score}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-white">
                            {lead.business_name}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-xs text-zinc-400">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span>
                              {lead.niche} • {lead.city}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
                          >
                            <Globe className="h-3 w-3" />
                            {statusMeta.label}
                          </span>
                          {lead.website_url && (
                            <div className="mt-1 max-w-[220px] truncate text-xs text-zinc-500">
                              {lead.website_url}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1 text-xs">
                            {lead.normalized_phone ? (
                              <a
                                href={`https://wa.me/${lead.normalized_phone}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex w-fit items-center gap-1.5 text-emerald-400 hover:underline"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                +{lead.normalized_phone}
                              </a>
                            ) : (
                              <span className="text-zinc-500">Sin teléfono</span>
                            )}
                            {lead.email ? (
                              <span className="inline-flex items-center gap-1.5 text-sky-300">
                                <Mail className="h-3.5 w-3.5" />
                                {lead.email}
                              </span>
                            ) : (
                              <span className="text-zinc-500">
                                Email pendiente (Fase 3)
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-zinc-300">
                          {lead.google_rating ? (
                            <div className="flex items-center gap-1">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                              <span className="font-semibold">
                                {lead.google_rating}
                              </span>
                              <span className="text-zinc-500">
                                ({lead.google_reviews_count})
                              </span>
                            </div>
                          ) : (
                            <span className="text-zinc-500">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Historial de campañas */}
        {campaigns.length > 0 && (
          <section className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-200">
              <History className="h-4 w-4 text-zinc-400" />
              Últimas Búsquedas (Campañas)
            </h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {campaigns.slice(0, 6).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-medium text-zinc-200">{c.name}</div>
                    <div className="text-zinc-500">
                      {c.source === "demo" ? "Demo" : "Google Places"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-emerald-400">
                      +{c.total_saved} nuevos
                    </div>
                    <div className="text-zinc-500">{c.total_found} vistos</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
