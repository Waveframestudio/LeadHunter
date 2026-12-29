"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Search,
  Loader2,
  Globe,
  MessageCircle,
  Mail,
  Star,
  MapPin,
  CheckCircle2,
  AlertCircle,
  History,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  ScanSearch,
  LayoutGrid,
  Table2,
  FileText,
  Download,
  Send,
  ArrowUpRight,
} from "lucide-react";
import type { Campaign, CrmStatus, Lead, Template } from "@/types/lead";
import { CRM_STAGES, WEBSITE_STATUS_META } from "@/lib/crm/constants";
import { LeadHunterLogo } from "./LeadHunterLogo";
import { LeadKanban } from "./LeadKanban";
import { LeadDetailDrawer } from "./LeadDetailDrawer";
import { TemplatesModal } from "./TemplatesModal";

interface Props {
  hasGooglePlacesKey: boolean;
  defaultCountryCode: string;
}

const QUICK_PRESETS = [
  { niche: "Odontólogos", city: "Córdoba" },
  { niche: "Inmobiliarias", city: "Buenos Aires" },
  { niche: "Estéticas", city: "Rosario" },
];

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
  const [isBatchAuditing, setIsBatchAuditing] = useState(false);
  const [auditingLeadId, setAuditingLeadId] = useState<string | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);

  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const [websiteFilter, setWebsiteFilter] = useState<string>("ALL");
  const [crmFilter, setCrmFilter] = useState<string>("ALL");
  const [campaignFilter, setCampaignFilter] = useState<string>("ALL");
  const [minScore, setMinScore] = useState<string>("0");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [onlyWithEmail, setOnlyWithEmail] = useState(false);
  const [onlyWithWhatsApp, setOnlyWithWhatsApp] = useState(false);

  const buildFilterParams = useCallback(() => {
    const params = new URLSearchParams();
    if (websiteFilter !== "ALL") params.set("websiteStatus", websiteFilter);
    if (crmFilter !== "ALL") params.set("crmStatus", crmFilter);
    if (campaignFilter !== "ALL") params.set("campaignId", campaignFilter);
    if (minScore !== "0") params.set("minScore", minScore);
    if (searchQuery.trim()) params.set("search", searchQuery.trim());
    if (onlyWithEmail) params.set("hasEmail", "true");
    if (onlyWithWhatsApp) params.set("hasWhatsApp", "true");
    return params;
  }, [
    websiteFilter,
    crmFilter,
    campaignFilter,
    minScore,
    searchQuery,
    onlyWithEmail,
    onlyWithWhatsApp,
  ]);

  const fetchTemplates = useCallback(async () => {
    try {
      const res = await fetch("/api/templates");
      const json = await res.json();
      if (res.ok) setTemplates(json.templates ?? []);
    } catch {
      // Silencioso
    }
  }, []);

  const fetchWorkspaceData = useCallback(async () => {
    setIsLoadingData(true);
    try {
      const params = buildFilterParams();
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
  }, [buildFilterParams]);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchWorkspaceData();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchWorkspaceData]);

  async function executeHunt(targetNiche: string, targetCity: string) {
    setErrorMsg(null);
    setStatusBanner(null);
    setIsHunting(true);

    try {
      const res = await fetch("/api/hunt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          niche: targetNiche,
          city: targetCity,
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

      const { sourceUsed, totalFound, totalSaved, duplicatesSkipped } = data.stats;
      setStatusBanner(
        `${targetNiche} en ${targetCity} (${sourceUsed === "demo" ? "Demo" : "Google Places"}) — ${totalFound} encontrados, ${totalSaved} nuevos, ${duplicatesSkipped} duplicados omitidos.`
      );
      await fetchWorkspaceData();
    } catch {
      setErrorMsg("Error de red al ejecutar la búsqueda.");
    } finally {
      setIsHunting(false);
    }
  }

  async function handleHunt(e: React.FormEvent) {
    e.preventDefault();
    await executeHunt(niche, city);
  }

  async function handlePresetHunt(preset: { niche: string; city: string }) {
    setNiche(preset.niche);
    setCity(preset.city);
    await executeHunt(preset.niche, preset.city);
  }

  async function handleBatchAudit() {
    setErrorMsg(null);
    setStatusBanner(null);
    setIsBatchAuditing(true);

    try {
      const res = await fetch("/api/leads/audit-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 12 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Error durante la auditoría masiva.");
        return;
      }

      setStatusBanner(
        `Auditoría completada: ${data.auditedCount} leads analizados, ${data.emailsFound} emails nuevos descubiertos.`
      );
      await fetchWorkspaceData();
    } catch {
      setErrorMsg("Error de red al auditar leads.");
    } finally {
      setIsBatchAuditing(false);
    }
  }

  async function handleSingleAudit(leadId: string) {
    setErrorMsg(null);
    setAuditingLeadId(leadId);
    try {
      const res = await fetch(`/api/leads/${leadId}/audit`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Error al auditar el lead.");
        return;
      }
      const updated = data.lead as Lead;
      setLeads((prev) => prev.map((l) => (l.id === leadId ? updated : l)));
      if (selectedLead?.id === leadId) setSelectedLead(updated);
    } catch {
      setErrorMsg("Error de red al auditar el lead.");
    } finally {
      setAuditingLeadId(null);
    }
  }

  async function handleChangeCrmStatus(leadId: string, newStatus: CrmStatus) {
    const previous = leads;
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, crm_status: newStatus } : l))
    );
    if (selectedLead?.id === leadId) {
      setSelectedLead((prev) => (prev ? { ...prev, crm_status: newStatus } : null));
    }

    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ crm_status: newStatus }),
      });
      if (!res.ok) {
        setLeads(previous);
        setErrorMsg("No se pudo actualizar la etapa del lead.");
        return;
      }
      const data = await res.json();
      if (data.lead) {
        setLeads((prev) =>
          prev.map((l) => (l.id === leadId ? (data.lead as Lead) : l))
        );
      }
    } catch {
      setLeads(previous);
      setErrorMsg("Error de red actualizando etapa.");
    }
  }

  function handleExportCsv() {
    const params = buildFilterParams();
    window.location.href = `/api/leads/export?${params.toString()}`;
  }

  function handleLeadUpdated(updated: Lead) {
    setLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
    setSelectedLead(updated);
  }

  function handleLeadDeleted(leadId: string) {
    setLeads((prev) => prev.filter((l) => l.id !== leadId));
    setSelectedLead(null);
  }

  const opportunityCount = leads.filter(
    (l) =>
      l.website_status === "NO_WEBSITE" ||
      l.website_status === "SOCIAL_ONLY" ||
      l.website_status === "BROKEN_OR_OUTDATED"
  ).length;
  const whatsappCount = leads.filter((l) => l.has_whatsapp).length;
  const emailCount = leads.filter((l) => Boolean(l.email)).length;
  const wonCount = leads.filter((l) => l.crm_status === "WON").length;

  return (
    <div className="flex min-h-screen flex-col bg-[#EFE4D2] text-[#2A1E17]">
      {/* Barra Superior Editorial — 30% Espresso Bark */}
      <header className="sticky top-0 z-30 border-b border-[#3D2C22] bg-[#2A1E17] text-[#EFE4D2]">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-4 px-5 py-3">
          <div className="flex items-center gap-3">
            <LeadHunterLogo size={34} />
            <div className="flex items-baseline gap-2.5">
              <span className="text-[15px] font-bold tracking-tight text-white">
                LeadHunter
              </span>
              <span className="hidden h-3.5 w-px bg-[#EFE4D2]/20 sm:inline-block" />
              <span className="hidden text-xs font-medium text-[#EFE4D2]/60 sm:inline-block">
                WaveFrame Studio
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleBatchAudit}
              disabled={isBatchAuditing || leads.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#EFE4D2]/15 bg-[#3D2C22] px-3 py-1.5 font-medium text-[#EFE4D2] transition hover:border-[#FF5A4E]/70 hover:text-white disabled:opacity-40"
            >
              {isBatchAuditing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF5A4E]" />
              ) : (
                <ScanSearch className="h-3.5 w-3.5 text-[#FF5A4E]" />
              )}
              <span className="hidden sm:inline">Auditar lote</span>
            </button>

            <button
              type="button"
              onClick={() => setIsTemplatesOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#EFE4D2]/15 bg-transparent px-3 py-1.5 font-medium text-[#EFE4D2]/85 transition hover:bg-[#3D2C22] hover:text-white"
            >
              <FileText className="h-3.5 w-3.5" />
              Plantillas
              <span className="font-mono text-[11px] text-[#EFE4D2]/55">
                {templates.length}
              </span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={leads.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#EFE4D2]/15 bg-transparent px-3 py-1.5 font-medium text-[#EFE4D2]/85 transition hover:bg-[#3D2C22] hover:text-white disabled:opacity-35"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">CSV</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1380px] flex-1 flex-col gap-5 px-5 py-6">
        {/* Franja Arquitectónica de Métricas (reemplaza las 5 cajas genéricas) */}
        <section className="grid grid-cols-2 divide-y divide-[#D6C3A8] overflow-hidden rounded-lg border border-[#D6C3A8] bg-[#F7F0E4] sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          <div className="px-5 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B5649]">
              Leads
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#2A1E17]">
              {leads.length}
            </p>
          </div>
          <div className="px-5 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B5649]">
              Sin Web / Redes
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#FF5A4E]">
              {opportunityCount}
            </p>
          </div>
          <div className="px-5 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B5649]">
              WhatsApp
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#2A1E17]">
              {whatsappCount}
            </p>
          </div>
          <div className="px-5 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B5649]">
              Emails
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#2A1E17]">
              {emailCount}
            </p>
          </div>
          <div className="col-span-2 flex items-center justify-between bg-[#2A1E17] px-5 py-3.5 text-[#EFE4D2] sm:col-span-1 sm:block">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#EFE4D2]/65">
              Ganados
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#FF5A4E]">
              {wonCount}
            </p>
          </div>
        </section>

        {/* Barra de Comando Hunter (compacta y directa) */}
        <section className="rounded-lg border border-[#D6C3A8] bg-[#F7F0E4] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#2A1E17]">
                Buscador de Prospectos
              </h2>
              <span className="text-xs text-[#6B5649]">
                · Deduplicación automática por negocio y teléfono
              </span>
            </div>

            {/* Segmented Control limpio en lugar de radios nativos */}
            <div className="inline-flex rounded-md border border-[#D6C3A8] bg-[#EFE4D2] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setMode("demo")}
                className={`rounded px-2.5 py-1 transition ${
                  mode === "demo"
                    ? "bg-[#2A1E17] text-[#EFE4D2]"
                    : "text-[#6B5649] hover:text-[#2A1E17]"
                }`}
              >
                Demo
              </button>
              <button
                type="button"
                disabled={!hasGooglePlacesKey}
                onClick={() => setMode("auto")}
                title={
                  hasGooglePlacesKey
                    ? "Usar Google Places API"
                    : "Agregá GOOGLE_PLACES_API_KEY en .env.local para activar"
                }
                className={`rounded px-2.5 py-1 transition disabled:cursor-not-allowed disabled:opacity-45 ${
                  mode === "auto"
                    ? "bg-[#2A1E17] text-[#EFE4D2]"
                    : "text-[#6B5649] hover:text-[#2A1E17]"
                }`}
              >
                Google Places
              </button>
            </div>
          </div>

          <form onSubmit={handleHunt} className="grid gap-2.5 md:grid-cols-12">
            <div className="md:col-span-4">
              <input
                type="text"
                required
                aria-label="Rubro o nicho"
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                placeholder="Rubro (ej: Odontólogos, Inmobiliarias)"
                className="w-full rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-3 py-2 text-sm text-[#2A1E17] placeholder-[#6B5649]/65 focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <input
                type="text"
                required
                aria-label="Ciudad o zona"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ciudad o barrio (ej: Córdoba)"
                className="w-full rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-3 py-2 text-sm text-[#2A1E17] placeholder-[#6B5649]/65 focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="País para WhatsApp"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="w-full rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-3 py-2 text-sm text-[#2A1E17] focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none"
              >
                <option value="54">AR (+54)</option>
                <option value="52">MX (+52)</option>
                <option value="34">ES (+34)</option>
                <option value="57">CO (+57)</option>
                <option value="56">CL (+56)</option>
                <option value="598">UY (+598)</option>
                <option value="1">US (+1)</option>
              </select>
            </div>

            <div className="md:col-span-1">
              <input
                type="number"
                aria-label="Cantidad de resultados"
                min={1}
                max={20}
                value={maxResults}
                onChange={(e) => setMaxResults(Number(e.target.value))}
                className="w-full rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-3 py-2 font-mono text-sm text-[#2A1E17] focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={isHunting}
                className="flex h-full w-full items-center justify-center gap-2 rounded-md bg-[#FF5A4E] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#E6493D] disabled:opacity-60"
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

          {errorMsg && (
            <div className="mt-3 flex items-center gap-2 rounded-md border border-[#FF5A4E]/40 bg-[#FF5A4E]/12 px-3.5 py-2 text-xs font-medium text-[#8C1D16]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#FF5A4E]" />
              {errorMsg}
            </div>
          )}

          {statusBanner && (
            <div className="mt-3 flex items-center gap-2 rounded-md bg-[#2A1E17] px-3.5 py-2 text-xs font-medium text-[#EFE4D2]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#FF5A4E]" />
              <span>{statusBanner}</span>
            </div>
          )}
        </section>

        {/* Área Principal de Datos (ocupa el resto del viewport) */}
        <section className="flex flex-1 flex-col overflow-hidden rounded-lg border border-[#D6C3A8] bg-[#F7F0E4]">
          {/* Toolbar de vistas + búsqueda + filtros */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#D6C3A8] px-4 py-3">
            <div className="inline-flex rounded-md border border-[#D6C3A8] bg-[#EFE4D2] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === "table"
                    ? "bg-[#2A1E17] text-[#EFE4D2]"
                    : "text-[#6B5649] hover:text-[#2A1E17]"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Tabla
              </button>
              <button
                type="button"
                onClick={() => setViewMode("kanban")}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold transition ${
                  viewMode === "kanban"
                    ? "bg-[#2A1E17] text-[#EFE4D2]"
                    : "text-[#6B5649] hover:text-[#2A1E17]"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Kanban
              </button>
            </div>

            <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
              <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#6B5649]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrar por nombre, rubro o ciudad..."
                  className="w-full rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 py-1.5 pl-8 pr-3 text-xs text-[#2A1E17] placeholder-[#6B5649]/70 focus:border-[#2A1E17] focus:outline-none"
                />
              </div>

              <select
                value={minScore}
                onChange={(e) => setMinScore(e.target.value)}
                className="rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-2.5 py-1.5 text-xs font-medium text-[#2A1E17] focus:border-[#2A1E17] focus:outline-none"
              >
                <option value="0">Score: Todos</option>
                <option value="50">Score ≥ 50</option>
                <option value="70">Score ≥ 70</option>
                <option value="85">Score ≥ 85</option>
              </select>

              <select
                value={crmFilter}
                onChange={(e) => setCrmFilter(e.target.value)}
                className="rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-2.5 py-1.5 text-xs font-medium text-[#2A1E17] focus:border-[#2A1E17] focus:outline-none"
              >
                <option value="ALL">Todas las etapas</option>
                {CRM_STAGES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>

              {campaigns.length > 0 && (
                <select
                  value={campaignFilter}
                  onChange={(e) => setCampaignFilter(e.target.value)}
                  className="max-w-[170px] rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-2.5 py-1.5 text-xs font-medium text-[#2A1E17] focus:border-[#2A1E17] focus:outline-none"
                >
                  <option value="ALL">Todas las campañas</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}

              <button
                onClick={fetchWorkspaceData}
                title="Recargar datos"
                className="inline-flex items-center justify-center rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 p-1.5 text-[#2A1E17] hover:bg-[#E4D4BC]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Sub-barra de filtros de presencia web */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#D6C3A8] bg-[#EFE4D2]/45 px-4 py-2">
            {[
              { key: "ALL", label: "Todos" },
              { key: "OPPORTUNITY", label: "Oportunidades" },
              { key: "NO_WEBSITE", label: "Sin Web" },
              { key: "SOCIAL_ONLY", label: "Solo Redes" },
              { key: "BROKEN_OR_OUTDATED", label: "Web Deficiente" },
            ].map((f) => (
              <button
                key={f.key}
                onClick={() => setWebsiteFilter(f.key)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  websiteFilter === f.key
                    ? "bg-[#FF5A4E] text-white"
                    : "text-[#6B5649] hover:bg-[#E4D4BC]/70 hover:text-[#2A1E17]"
                }`}
              >
                {f.label}
              </button>
            ))}

            <span className="mx-1.5 h-3.5 w-px bg-[#D6C3A8]" />

            <button
              onClick={() => setOnlyWithWhatsApp((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
                onlyWithWhatsApp
                  ? "border-[#2A1E17] bg-[#2A1E17] text-[#EFE4D2]"
                  : "border-[#D6C3A8] bg-[#F7F0E4] text-[#6B5649] hover:text-[#2A1E17]"
              }`}
            >
              <MessageCircle className="h-3 w-3" />
              WhatsApp
            </button>

            <button
              onClick={() => setOnlyWithEmail((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
                onlyWithEmail
                  ? "border-[#2A1E17] bg-[#2A1E17] text-[#EFE4D2]"
                  : "border-[#D6C3A8] bg-[#F7F0E4] text-[#6B5649] hover:text-[#2A1E17]"
              }`}
            >
              <Mail className="h-3 w-3" />
              Email
            </button>
          </div>

          {/* Contenido Principal */}
          {isLoadingData ? (
            <div className="flex flex-1 items-center justify-center py-20 text-xs font-medium text-[#6B5649]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#FF5A4E]" />
              Sincronizando leads...
            </div>
          ) : leads.length === 0 ? (
            <div className="bg-linen-grid flex flex-1 flex-col items-center justify-center px-6 py-20 text-center">
              <div className="mb-3 rounded-lg border border-[#D6C3A8] bg-[#F7F0E4] p-2.5 shadow-xs">
                <LeadHunterLogo size={32} />
              </div>
              <p className="text-sm font-bold text-[#2A1E17]">
                Tu radar de prospectos está listo
              </p>
              <p className="mt-1 max-w-md text-xs text-[#6B5649]">
                Ejecutá una búsqueda arriba o probá uno de estos nichos con alta
                tasa de negocios sin sitio web:
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {QUICK_PRESETS.map((preset) => (
                  <button
                    key={`${preset.niche}-${preset.city}`}
                    type="button"
                    disabled={isHunting}
                    onClick={() => handlePresetHunt(preset)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#D6C3A8] bg-[#F7F0E4] px-3 py-1.5 text-xs font-semibold text-[#2A1E17] transition hover:border-[#FF5A4E] hover:text-[#FF5A4E] disabled:opacity-50"
                  >
                    {preset.niche} · {preset.city}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
            </div>
          ) : viewMode === "kanban" ? (
            <LeadKanban
              leads={leads}
              onSelectLead={(lead) => setSelectedLead(lead)}
              onChangeStatus={handleChangeCrmStatus}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#2A1E17] text-[11px] font-semibold uppercase tracking-wider text-[#EFE4D2]/85">
                  <tr>
                    <th className="px-4 py-2.5">Score</th>
                    <th className="px-4 py-2.5">Negocio</th>
                    <th className="px-4 py-2.5">Presencia Web</th>
                    <th className="px-4 py-2.5">Contacto</th>
                    <th className="px-4 py-2.5">Etapa</th>
                    <th className="px-4 py-2.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6C3A8]/70">
                  {leads.map((lead) => {
                    const statusMeta = WEBSITE_STATUS_META[lead.website_status];
                    const isRowAuditing = auditingLeadId === lead.id;
                    return (
                      <tr
                        key={lead.id}
                        onClick={() => setSelectedLead(lead)}
                        className="cursor-pointer transition hover:bg-[#EFE4D2]/70"
                      >
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex h-7 w-9 items-center justify-center rounded-md font-mono text-xs font-bold tabular-nums ${
                              lead.lead_score >= 75
                                ? "bg-[#FF5A4E] text-white"
                                : lead.lead_score >= 50
                                  ? "bg-[#2A1E17] text-[#EFE4D2]"
                                  : "bg-[#E4D4BC] text-[#2A1E17]"
                            }`}
                          >
                            {lead.lead_score}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#2A1E17]">
                            {lead.business_name}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-xs text-[#6B5649]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {lead.niche} · {lead.city}
                            </span>
                            {lead.google_rating && (
                              <span className="inline-flex items-center gap-0.5 font-mono text-[11px] font-medium text-[#2A1E17]">
                                <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                                {lead.google_rating} ({lead.google_reviews_count})
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                            >
                              <Globe className="h-3 w-3" />
                              {statusMeta.label}
                            </span>

                            {lead.has_ssl === false && lead.website_url && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-[#FF5A4E]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#B53027]">
                                <ShieldAlert className="h-3 w-3" />
                                Sin SSL
                              </span>
                            )}
                            {lead.has_ssl === true && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-900">
                                <ShieldCheck className="h-3 w-3" />
                                SSL
                              </span>
                            )}
                            {lead.is_mobile_friendly === false && lead.website_url && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-orange-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-orange-950">
                                <Smartphone className="h-3 w-3" />
                                No Mobile
                              </span>
                            )}
                          </div>
                          {lead.audit_notes && (
                            <p
                              className="mt-1 max-w-[240px] truncate text-[11px] text-[#6B5649]"
                              title={lead.audit_notes}
                            >
                              {lead.audit_notes}
                            </p>
                          )}
                        </td>
                        <td
                          className="px-4 py-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex flex-col gap-1 text-xs">
                            {lead.normalized_phone ? (
                              <span className="inline-flex w-fit items-center gap-1.5 font-mono text-[11px] font-medium text-emerald-900">
                                <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                                +{lead.normalized_phone}
                              </span>
                            ) : (
                              <span className="text-[#6B5649]/55">—</span>
                            )}
                            {lead.email ? (
                              <span className="inline-flex w-fit items-center gap-1.5 text-[11px] font-medium text-[#2A1E17]">
                                <Mail className="h-3.5 w-3.5 text-[#FF5A4E]" />
                                {lead.email}
                              </span>
                            ) : (
                              <span className="text-[11px] text-[#6B5649]/55">
                                Sin email
                              </span>
                            )}
                          </div>
                        </td>
                        <td
                          className="px-4 py-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            value={lead.crm_status}
                            onChange={(e) =>
                              handleChangeCrmStatus(
                                lead.id,
                                e.target.value as CrmStatus
                              )
                            }
                            className="rounded-md border border-[#D6C3A8] bg-[#EFE4D2] px-2 py-1 text-xs font-semibold text-[#2A1E17] focus:border-[#FF5A4E] focus:outline-none"
                          >
                            {CRM_STAGES.map((s) => (
                              <option key={s.key} value={s.key}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td
                          className="px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedLead(lead)}
                              className="inline-flex items-center gap-1 rounded-md bg-[#FF5A4E] px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-[#E6493D]"
                            >
                              <Send className="h-3 w-3" />
                              Contactar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSingleAudit(lead.id)}
                              disabled={isRowAuditing}
                              title="Auditar web y buscar email"
                              className="inline-flex items-center justify-center rounded-md border border-[#D6C3A8] bg-[#EFE4D2] p-1.5 text-[#2A1E17] transition hover:border-[#2A1E17] disabled:opacity-50"
                            >
                              {isRowAuditing ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <ScanSearch className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Historial compacto de campañas */}
        {campaigns.length > 0 && (
          <section className="rounded-lg border border-[#D6C3A8] bg-[#F7F0E4] px-4 py-3">
            <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#6B5649]">
              <History className="h-3.5 w-3.5 text-[#FF5A4E]" />
              Campañas Recientes
            </div>
            <div className="flex flex-wrap gap-2">
              {campaigns.slice(0, 6).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    setCampaignFilter((curr) => (curr === c.id ? "ALL" : c.id))
                  }
                  className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs transition ${
                    campaignFilter === c.id
                      ? "border-[#FF5A4E] bg-[#FF5A4E]/10 font-semibold text-[#2A1E17]"
                      : "border-[#D6C3A8] bg-[#EFE4D2]/60 text-[#2A1E17] hover:border-[#2A1E17]/40"
                  }`}
                >
                  <span>{c.name}</span>
                  <span className="font-mono text-[11px] font-bold text-[#FF5A4E]">
                    +{c.total_saved}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Footer Minimalista tipo Status Bar SaaS (Linear / Supabase style) */}
      <footer className="mt-auto border-t border-[#D6C3A8] bg-[#E8D9C3]/80">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-3 px-5 py-2.5 text-[11px] text-[#6B5649]">
          <div className="flex items-center gap-2">
            <LeadHunterLogo size={16} />
            <span className="font-semibold text-[#2A1E17]">LeadHunter</span>
            <span>·</span>
            <span>WaveFrame Studio</span>
            <span className="font-mono text-[10px] text-[#6B5649]/80">v1.0</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              Supabase activo
            </span>
            <span>·</span>
            <span className="font-medium text-[#2A1E17]">
              Fuente: {hasGooglePlacesKey ? "Google Places API" : "Modo Demo"}
            </span>
            <span>·</span>
            <span className="font-mono tabular-nums">
              {leads.length} leads en vista
            </span>
          </div>
        </div>
      </footer>

      {/* Drawer de Detalle + Outreach 1-Click */}
      <LeadDetailDrawer
        lead={selectedLead}
        templates={templates}
        onClose={() => setSelectedLead(null)}
        onLeadUpdated={handleLeadUpdated}
        onLeadDeleted={handleLeadDeleted}
      />

      {/* Modal de Plantillas */}
      <TemplatesModal
        isOpen={isTemplatesOpen}
        templates={templates}
        onClose={() => setIsTemplatesOpen(false)}
        onTemplatesChanged={fetchTemplates}
      />
    </div>
  );
}
