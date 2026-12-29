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
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  ScanSearch,
  LayoutGrid,
  Table2,
  SlidersHorizontal,
  FileText,
  Download,
  Send,
} from "lucide-react";
import type { Campaign, CrmStatus, Lead, Template } from "@/types/lead";
import { CRM_STAGES, WEBSITE_STATUS_META } from "@/lib/crm/constants";
import { LeadKanban } from "./LeadKanban";
import { LeadDetailDrawer } from "./LeadDetailDrawer";
import { TemplatesModal } from "./TemplatesModal";

interface Props {
  hasGooglePlacesKey: boolean;
  defaultCountryCode: string;
}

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

  async function handleHunt(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setStatusBanner(null);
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

      const { sourceUsed, totalFound, totalSaved, duplicatesSkipped } = data.stats;
      setStatusBanner(
        `Búsqueda completada (${sourceUsed === "demo" ? "Modo Demo" : "Google Places"}): ${totalFound} encontrados • ${totalSaved} nuevos guardados • ${duplicatesSkipped} duplicados omitidos.`
      );
      await fetchWorkspaceData();
    } catch {
      setErrorMsg("Error de red al ejecutar la búsqueda.");
    } finally {
      setIsHunting(false);
    }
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
        `Auditoría completada: ${data.auditedCount} leads analizados • ${data.emailsFound} emails nuevos descubiertos • Scores recalculados.`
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
    <div className="min-h-screen bg-[#EFE4D2] text-[#2A1E17]">
      {/* Top Navbar — 30% Espresso Bark (#2A1E17) */}
      <header className="sticky top-0 z-30 border-b border-[#3D2C22] bg-[#2A1E17] text-[#EFE4D2] shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FF5A4E] text-white shadow-xs">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                LeadHunter
              </h1>
              <p className="text-xs text-[#EFE4D2]/70">
                Prospección, Auditoría y Mini-CRM para Agencia Web
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <button
              type="button"
              onClick={() => setIsTemplatesOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#EFE4D2]/20 bg-[#3D2C22] px-3 py-1.5 font-medium text-[#EFE4D2] transition hover:border-[#FF5A4E] hover:text-white"
            >
              <FileText className="h-3.5 w-3.5 text-[#FF5A4E]" />
              Plantillas ({templates.length})
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={leads.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#EFE4D2]/20 bg-[#3D2C22] px-3 py-1.5 font-medium text-[#EFE4D2] transition hover:border-[#EFE4D2]/50 hover:text-white disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>

            <span className="hidden items-center gap-1.5 rounded-full bg-[#3D2C22] px-3 py-1 font-medium text-[#EFE4D2] md:inline-flex">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Supabase
            </span>
            <span className="hidden items-center gap-1.5 rounded-full bg-[#FF5A4E]/20 px-3 py-1 font-semibold text-[#FF8A80] sm:inline-flex">
              <Sparkles className="h-3.5 w-3.5 text-[#FF5A4E]" />
              {hasGooglePlacesKey ? "Google Places" : "Modo Demo"}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        {/* KPIs rápidos */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl border border-[#D8C6AC] bg-[#F7F0E4] p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#6B5649]">
              Leads Visibles
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#2A1E17]">
              {leads.length}
            </p>
          </div>
          <div className="rounded-xl border border-[#FF5A4E]/35 bg-[#F7F0E4] p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#6B5649]">
              Oportunidades Web
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#FF5A4E]">
              {opportunityCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#D8C6AC] bg-[#F7F0E4] p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#6B5649]">
              Con WhatsApp
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#2A1E17]">
              {whatsappCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#D8C6AC] bg-[#F7F0E4] p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#6B5649]">
              Emails Extraídos
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#2A1E17]">
              {emailCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#2A1E17] bg-[#2A1E17] p-4 text-[#EFE4D2] shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#EFE4D2]/75">
              Clientes Ganados
            </p>
            <p className="mt-1 text-2xl font-extrabold text-[#FF5A4E]">
              {wonCount}
            </p>
          </div>
        </section>

        {/* Formulario Hunter */}
        <section className="rounded-2xl border border-[#D8C6AC] bg-[#F7F0E4] p-6 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#2A1E17]">
                Nueva Búsqueda de Clientes (Hunter)
              </h2>
              <p className="text-xs text-[#6B5649]">
                Busca negocios por rubro y ciudad, deduplica automáticamente y
                audita su presencia web.
              </p>
            </div>

            <button
              type="button"
              onClick={handleBatchAudit}
              disabled={isBatchAuditing || leads.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2A1E17] px-3.5 py-2 text-xs font-semibold text-[#EFE4D2] transition hover:bg-[#3D2C22] disabled:opacity-45"
            >
              {isBatchAuditing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#FF5A4E]" />
                  Auditando y buscando emails...
                </>
              ) : (
                <>
                  <ScanSearch className="h-4 w-4 text-[#FF5A4E]" />
                  Auditar Webs + Buscar Emails
                </>
              )}
            </button>
          </div>

          <form onSubmit={handleHunt} className="grid gap-4 md:grid-cols-12">
            <div className="md:col-span-4">
              <label className="mb-1.5 block text-xs font-semibold text-[#2A1E17]">
                Rubro / Nicho
              </label>
              <input
                type="text"
                required
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                placeholder="Ej: Odontólogos, Inmobiliarias, Estéticas"
                className="w-full rounded-lg border border-[#D8C6AC] bg-[#EFE4D2]/60 px-3 py-2 text-sm text-[#2A1E17] placeholder-[#6B5649]/60 focus:border-[#FF5A4E] focus:outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <label className="mb-1.5 block text-xs font-semibold text-[#2A1E17]">
                Ciudad / Zona
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ej: Córdoba, Palermo, Rosario"
                className="w-full rounded-lg border border-[#D8C6AC] bg-[#EFE4D2]/60 px-3 py-2 text-sm text-[#2A1E17] placeholder-[#6B5649]/60 focus:border-[#FF5A4E] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-[#2A1E17]">
                País (WhatsApp)
              </label>
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="w-full rounded-lg border border-[#D8C6AC] bg-[#EFE4D2]/60 px-3 py-2 text-sm text-[#2A1E17] focus:border-[#FF5A4E] focus:outline-none"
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
              <label className="mb-1.5 block text-xs font-semibold text-[#2A1E17]">
                Cant.
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={maxResults}
                onChange={(e) => setMaxResults(Number(e.target.value))}
                className="w-full rounded-lg border border-[#D8C6AC] bg-[#EFE4D2]/60 px-3 py-2 text-sm text-[#2A1E17] focus:border-[#FF5A4E] focus:outline-none"
              />
            </div>

            {/* CTA Principal — 10% Coral Flame (#FF5A4E) */}
            <div className="flex items-end md:col-span-2">
              <button
                type="submit"
                disabled={isHunting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#FF5A4E] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#E6493D] disabled:opacity-60"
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
          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#6B5649]">
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
              <input
                type="radio"
                name="huntMode"
                checked={mode === "demo"}
                onChange={() => setMode("demo")}
                className="accent-[#FF5A4E]"
              />
              Modo Demo (gratis, sin API Key)
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
              <input
                type="radio"
                name="huntMode"
                checked={mode === "auto"}
                disabled={!hasGooglePlacesKey}
                onChange={() => setMode("auto")}
                className="accent-[#FF5A4E]"
              />
              Google Places API (Real){" "}
              {!hasGooglePlacesKey && (
                <span className="text-[#6B5649]/70">
                  (pegá GOOGLE_PLACES_API_KEY)
                </span>
              )}
            </label>
          </div>

          {errorMsg && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#FF5A4E]/40 bg-[#FF5A4E]/15 px-4 py-2.5 text-sm font-medium text-[#8C1D16]">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#FF5A4E]" />
              {errorMsg}
            </div>
          )}

          {statusBanner && (
            <div className="mt-4 flex items-center gap-2 rounded-lg bg-[#2A1E17] px-4 py-2.5 text-sm font-medium text-[#EFE4D2]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FF5A4E]" />
              <span>{statusBanner}</span>
            </div>
          )}
        </section>

        {/* Contenedor Principal: Filtros + Vista Tabla / Kanban */}
        <section className="overflow-hidden rounded-2xl border border-[#D8C6AC] bg-[#F7F0E4] shadow-xs">
          {/* Barra superior de vista y búsqueda */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D8C6AC] p-4">
            <div className="flex items-center gap-1 rounded-lg border border-[#D8C6AC] bg-[#EFE4D2] p-1">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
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
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === "kanban"
                    ? "bg-[#2A1E17] text-[#EFE4D2]"
                    : "text-[#6B5649] hover:text-[#2A1E17]"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Pipeline Kanban
              </button>
            </div>

            {/* Filtros avanzados */}
            <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
              <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#6B5649]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar negocio, rubro o ciudad..."
                  className="w-full rounded-lg border border-[#D8C6AC] bg-[#EFE4D2]/70 py-1.5 pl-8 pr-3 text-xs text-[#2A1E17] placeholder-[#6B5649]/70 focus:border-[#FF5A4E] focus:outline-none"
                />
              </div>

              <select
                value={minScore}
                onChange={(e) => setMinScore(e.target.value)}
                className="rounded-lg border border-[#D8C6AC] bg-[#EFE4D2]/70 px-2.5 py-1.5 text-xs font-medium text-[#2A1E17] focus:border-[#FF5A4E] focus:outline-none"
              >
                <option value="0">Score: Todos</option>
                <option value="50">Score ≥ 50</option>
                <option value="70">Score ≥ 70 (Hot)</option>
                <option value="85">Score ≥ 85 (Top)</option>
              </select>

              <select
                value={crmFilter}
                onChange={(e) => setCrmFilter(e.target.value)}
                className="rounded-lg border border-[#D8C6AC] bg-[#EFE4D2]/70 px-2.5 py-1.5 text-xs font-medium text-[#2A1E17] focus:border-[#FF5A4E] focus:outline-none"
              >
                <option value="ALL">CRM: Todas las etapas</option>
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
                  className="max-w-[180px] rounded-lg border border-[#D8C6AC] bg-[#EFE4D2]/70 px-2.5 py-1.5 text-xs font-medium text-[#2A1E17] focus:border-[#FF5A4E] focus:outline-none"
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8C6AC] bg-[#EFE4D2] px-3 py-1.5 text-xs font-medium text-[#2A1E17] hover:bg-[#E4D4BC]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Actualizar
              </button>
            </div>
          </div>

          {/* Chips rápidos de presencia web y contacto */}
          <div className="flex flex-wrap items-center gap-2 border-b border-[#D8C6AC] bg-[#EFE4D2]/50 px-4 py-2.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#6B5649]" />
            {[
              { key: "ALL", label: "Todos" },
              { key: "OPPORTUNITY", label: "Oportunidades (Sin Web / Redes / Rota)" },
              { key: "NO_WEBSITE", label: "Sin Web (0%)" },
              { key: "SOCIAL_ONLY", label: "Solo Redes" },
              { key: "BROKEN_OR_OUTDATED", label: "Web Deficiente" },
            ].map((f) => (
              <button
                key={f.key}
                onClick={() => setWebsiteFilter(f.key)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  websiteFilter === f.key
                    ? "bg-[#FF5A4E] text-white shadow-xs"
                    : "border border-[#D8C6AC] bg-[#F7F0E4] text-[#2A1E17] hover:bg-[#E4D4BC]"
                }`}
              >
                {f.label}
              </button>
            ))}

            <span className="mx-1 h-4 w-px bg-[#D8C6AC]" />

            <button
              onClick={() => setOnlyWithWhatsApp((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                onlyWithWhatsApp
                  ? "border-[#2A1E17] bg-[#2A1E17] text-[#EFE4D2]"
                  : "border-[#D8C6AC] bg-[#F7F0E4] text-[#6B5649] hover:text-[#2A1E17]"
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Con WhatsApp
            </button>

            <button
              onClick={() => setOnlyWithEmail((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                onlyWithEmail
                  ? "border-[#2A1E17] bg-[#2A1E17] text-[#EFE4D2]"
                  : "border-[#D8C6AC] bg-[#F7F0E4] text-[#6B5649] hover:text-[#2A1E17]"
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
              Con Email
            </button>
          </div>

          {/* Contenido: Tabla o Kanban */}
          {isLoadingData ? (
            <div className="flex items-center justify-center py-16 text-sm text-[#6B5649]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#FF5A4E]" />
              Cargando leads desde Supabase...
            </div>
          ) : leads.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm font-semibold text-[#2A1E17]">
                No se encontraron leads con estos filtros.
              </p>
              <p className="mt-1 text-xs text-[#6B5649]">
                Probá cambiar los filtros o ejecutá una búsqueda arriba con &quot;Cazar Leads&quot;.
              </p>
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
                {/* Table Header — 30% Espresso Bark */}
                <thead className="bg-[#2A1E17] text-xs uppercase tracking-wide text-[#EFE4D2]">
                  <tr>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">Negocio</th>
                    <th className="px-4 py-3">Auditoría Web</th>
                    <th className="px-4 py-3">WhatsApp y Email</th>
                    <th className="px-4 py-3">Etapa CRM</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D8C6AC]/80">
                  {leads.map((lead) => {
                    const statusMeta = WEBSITE_STATUS_META[lead.website_status];
                    const isRowAuditing = auditingLeadId === lead.id;
                    return (
                      <tr
                        key={lead.id}
                        onClick={() => setSelectedLead(lead)}
                        className="cursor-pointer transition hover:bg-[#EFE4D2]/75"
                      >
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex h-8 w-10 items-center justify-center rounded-lg font-mono text-xs font-bold ${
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
                          <div className="font-bold text-[#2A1E17]">
                            {lead.business_name}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-xs text-[#6B5649]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {lead.niche} • {lead.city}
                            </span>
                            {lead.google_rating && (
                              <span className="inline-flex items-center gap-0.5 font-medium text-[#2A1E17]">
                                <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                                {lead.google_rating} ({lead.google_reviews_count})
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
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
                              className="mt-1 max-w-[240px] truncate text-xs text-[#6B5649]"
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
                              <span className="inline-flex w-fit items-center gap-1.5 font-medium text-emerald-800">
                                <MessageCircle className="h-3.5 w-3.5" />
                                +{lead.normalized_phone}
                              </span>
                            ) : (
                              <span className="text-[#6B5649]/60">
                                Sin teléfono
                              </span>
                            )}
                            {lead.email ? (
                              <span className="inline-flex w-fit items-center gap-1.5 font-medium text-[#2A1E17]">
                                <Mail className="h-3.5 w-3.5 text-[#FF5A4E]" />
                                {lead.email}
                              </span>
                            ) : (
                              <span className="text-[#6B5649]/60">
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
                            className="rounded-lg border border-[#D8C6AC] bg-[#EFE4D2] px-2 py-1 text-xs font-semibold text-[#2A1E17] focus:border-[#FF5A4E] focus:outline-none"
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
                              title="Enviar WhatsApp o Email con plantilla"
                              className="inline-flex items-center gap-1 rounded-lg bg-[#FF5A4E] px-2.5 py-1 text-xs font-semibold text-white shadow-xs transition hover:bg-[#E6493D]"
                            >
                              <Send className="h-3 w-3" />
                              Contactar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSingleAudit(lead.id)}
                              disabled={isRowAuditing}
                              title="Auditar web y buscar email"
                              className="inline-flex items-center gap-1 rounded-lg border border-[#D8C6AC] bg-[#EFE4D2] px-2 py-1 text-xs text-[#2A1E17] transition hover:border-[#2A1E17] disabled:opacity-50"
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

        {/* Historial de campañas */}
        {campaigns.length > 0 && (
          <section className="rounded-2xl border border-[#D8C6AC] bg-[#F7F0E4] p-5 shadow-xs">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#2A1E17]">
              <History className="h-4 w-4 text-[#FF5A4E]" />
              Últimas Búsquedas (Campañas)
            </h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {campaigns.slice(0, 6).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    setCampaignFilter((curr) => (curr === c.id ? "ALL" : c.id))
                  }
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition ${
                    campaignFilter === c.id
                      ? "border-[#FF5A4E] bg-[#FF5A4E]/10"
                      : "border-[#D8C6AC] bg-[#EFE4D2]/60 hover:border-[#2A1E17]/40"
                  }`}
                >
                  <div>
                    <div className="font-bold text-[#2A1E17]">{c.name}</div>
                    <div className="text-[#6B5649]">
                      {c.source === "demo" ? "Demo" : "Google Places"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-[#FF5A4E]">
                      +{c.total_saved} nuevos
                    </div>
                    <div className="text-[#6B5649]">{c.total_found} vistos</div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>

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
