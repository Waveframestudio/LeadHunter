"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  Loader2,
  MessageCircle,
  Mail,
  Star,
  MapPin,
  CheckCircle2,
  AlertCircle,
  History,
  RefreshCw,
  ScanSearch,
  LayoutGrid,
  Table2,
  FileText,
  Download,
  Send,
  ArrowUpRight,
  ArrowUpDown,
  Trash2,
  X,
} from "lucide-react";
import type { Campaign, CrmStatus, Lead, Template } from "@/types/lead";
import { CRM_STAGES, WEBSITE_STATUS_META } from "@/lib/crm/constants";
import { formatWhatsAppDisplay } from "@/lib/hunter/phone";
import { LeadHunterLogo } from "./LeadHunterLogo";
import { LeadKanban } from "./LeadKanban";
import { LeadDetailDrawer } from "./LeadDetailDrawer";
import { TemplatesModal } from "./TemplatesModal";
import { CustomSelect } from "./CustomSelect";

interface Props {
  hasGooglePlacesKey: boolean;
  defaultCountryCode: string;
  isDev: boolean;
  agencyUrl: string;
}

const QUICK_PRESETS = [
  { niche: "Odontólogos", city: "Córdoba" },
  { niche: "Inmobiliarias", city: "Buenos Aires" },
  { niche: "Estéticas", city: "Rosario" },
];

export function HunterWorkspace({
  hasGooglePlacesKey,
  defaultCountryCode,
  isDev,
  agencyUrl,
}: Props) {
  const [niche, setNiche] = useState("");
  const [city, setCity] = useState("");
  const [countryCode, setCountryCode] = useState(defaultCountryCode);
  const [maxResults, setMaxResults] = useState("");
  const [mode, setMode] = useState<"auto" | "demo">(
    hasGooglePlacesKey ? "auto" : "demo"
  );

  const [isHunting, setIsHunting] = useState(false);
  const [isBatchAuditing, setIsBatchAuditing] = useState(false);
  const [isClearingDemo, setIsClearingDemo] = useState(false);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const [auditingLeadId, setAuditingLeadId] = useState<string | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    title: string;
    detail?: string;
  } | null>(null);
  const [activeOperationLabel, setActiveOperationLabel] = useState<string>(
    "Sincronizando prospectos..."
  );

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
  const [sortBy, setSortBy] = useState<"score" | "name" | "reviews">("score");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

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

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const showToast = useCallback(
    (type: "success" | "error", title: string, detail?: string) => {
      setToast({ type, title, detail });
    },
    []
  );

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
      showToast("error", "No pudimos sincronizar tus prospectos", "Revisá tu conexión e intentá nuevamente.");
    } finally {
      setIsLoadingData(false);
    }
  }, [buildFilterParams, showToast]);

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
    setToast(null);
    setActiveOperationLabel(`Rastreando ${targetNiche} en ${targetCity}...`);
    setIsHunting(true);

    try {
      const res = await fetch("/api/hunt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          niche: targetNiche,
          city: targetCity,
          countryCode,
          maxResults: Number(maxResults) > 0 ? Number(maxResults) : 10,
          mode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        showToast("error", "No se pudo completar la búsqueda", data.error);
        return;
      }

      const { totalSaved, duplicatesSkipped } = data.stats;
      if (totalSaved > 0) {
        showToast(
          "success",
          `${totalSaved} ${totalSaved === 1 ? "nuevo prospecto" : "nuevos prospectos"} en ${targetCity}`,
          duplicatesSkipped > 0
            ? `${targetNiche} · ${duplicatesSkipped} ya estaban en tu base`
            : `${targetNiche} · listos en tu pipeline`
        );
      } else {
        showToast(
          "success",
          "Sin prospectos nuevos",
          `Los negocios encontrados de ${targetNiche} ya estaban guardados.`
        );
      }
      await fetchWorkspaceData();
    } catch {
      showToast("error", "Error de conexión", "No pudimos ejecutar la búsqueda.");
    } finally {
      setIsHunting(false);
      setActiveOperationLabel("Sincronizando prospectos...");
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
    setToast(null);
    setActiveOperationLabel("Analizando sitios web y buscando correos...");
    setIsBatchAuditing(true);

    try {
      const res = await fetch("/api/leads/audit-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 12 }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", "Error al analizar sitios", data.error);
        return;
      }

      showToast(
        "success",
        `${data.auditedCount} ${data.auditedCount === 1 ? "web analizada" : "webs analizadas"}`,
        data.emailsFound > 0
          ? `${data.emailsFound} ${data.emailsFound === 1 ? "correo encontrado" : "correos encontrados"} · scores actualizados`
          : "Diagnóstico técnico y scores actualizados"
      );
      await fetchWorkspaceData();
    } catch {
      showToast("error", "Error de conexión", "No pudimos analizar los sitios.");
    } finally {
      setIsBatchAuditing(false);
      setActiveOperationLabel("Sincronizando prospectos...");
    }
  }

  async function handleSingleAudit(leadId: string) {
    setAuditingLeadId(leadId);
    try {
      const res = await fetch(`/api/leads/${leadId}/audit`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", "Error al analizar el lead", data.error);
        return;
      }
      const updated = data.lead as Lead;
      setLeads((prev) => prev.map((l) => (l.id === leadId ? updated : l)));
      if (selectedLead?.id === leadId) setSelectedLead(updated);
      showToast(
        "success",
        `${updated.business_name} analizado`,
        data.emailFound && updated.email
          ? `Correo detectado: ${updated.email}`
          : `Score actualizado a ${updated.lead_score}`
      );
    } catch {
      showToast("error", "Error de conexión", "No se pudo analizar el lead.");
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
        showToast("error", "No se pudo cambiar la etapa");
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
      showToast("error", "Error de conexión al actualizar etapa");
    }
  }

  function handleExportCsv() {
    const params = buildFilterParams();
    window.location.href = `/api/leads/export?${params.toString()}`;
  }

  async function handleClearDemoData() {
    setToast(null);
    setIsClearingDemo(true);
    try {
      const res = await fetch("/api/leads/demo", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", "No se pudieron limpiar los datos", data.error);
        return;
      }
      setConfirmClearDemo(false);
      setCampaignFilter("ALL");
      if (selectedLead?.place_id?.startsWith("demo_")) {
        setSelectedLead(null);
      }
      showToast(
        "success",
        "Base de prueba limpia",
        `Se quitaron ${data.deletedLeadsCount} registros demo.`
      );
      await fetchWorkspaceData();
    } catch {
      showToast("error", "Error de conexión", "No pudimos limpiar los datos demo.");
    } finally {
      setIsClearingDemo(false);
    }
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
  const hasDemoData =
    leads.some((l) => l.place_id?.startsWith("demo_")) ||
    campaigns.some((c) => c.source === "demo");

  const sortedLeads = useMemo(() => {
    const copy = [...leads];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortBy === "score") {
        cmp = a.lead_score - b.lead_score;
      } else if (sortBy === "name") {
        cmp = a.business_name.localeCompare(b.business_name, "es");
      } else {
        cmp = (a.google_reviews_count ?? 0) - (b.google_reviews_count ?? 0);
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [leads, sortBy, sortDir]);

  function toggleSort(column: "score" | "name" | "reviews") {
    if (sortBy === column) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortDir(column === "name" ? "asc" : "desc");
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#EFE4D2] text-[#2A1E17]">
      {/* Barra Superior Editorial — 30% Espresso Bark */}
      <header className="sticky top-0 z-30 border-b border-[#3D2C22] bg-[#2A1E17] text-[#EFE4D2]">
        <div className="mx-auto flex w-full items-center justify-between gap-4 px-5 py-3 lg:px-8">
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

          <div className="flex items-center gap-1 text-xs">
            {hasDemoData &&
              (!confirmClearDemo ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearDemo(true)}
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium text-[#FF8A80] transition hover:bg-[#3D2C22] hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Limpiar Demo</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={isClearingDemo}
                    onClick={handleClearDemoData}
                    className="inline-flex items-center gap-1 rounded-md bg-[#FF5A4E] px-2.5 py-1.5 font-semibold text-white transition hover:bg-[#E6493D] disabled:opacity-50"
                  >
                    {isClearingDemo ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    ¿Confirmar?
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearDemo(false)}
                    className="rounded-md px-2 py-1.5 text-[#EFE4D2]/70 hover:text-white"
                  >
                    Cancelar
                  </button>
                </div>
              ))}

            <button
              type="button"
              onClick={handleBatchAudit}
              disabled={isBatchAuditing || leads.length === 0}
              title="Analiza sitios web, SSL, versión móvil y busca emails de tus prospectos"
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium text-[#EFE4D2]/85 transition hover:bg-[#3D2C22] hover:text-white disabled:opacity-35"
            >
              {isBatchAuditing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF5A4E]" />
              ) : (
                <ScanSearch className="h-3.5 w-3.5 text-[#FF5A4E]" />
              )}
              <span className="hidden sm:inline">Analizar webs</span>
            </button>

            <span className="mx-0.5 h-3.5 w-px bg-[#EFE4D2]/15" />

            <button
              type="button"
              onClick={() => setIsTemplatesOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium text-[#EFE4D2]/85 transition hover:bg-[#3D2C22] hover:text-white"
            >
              <FileText className="h-3.5 w-3.5" />
              Plantillas
              <span className="font-mono text-[11px] text-[#EFE4D2]/50">
                {templates.length}
              </span>
            </button>

            <span className="mx-0.5 h-3.5 w-px bg-[#EFE4D2]/15" />

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={leads.length === 0}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium text-[#EFE4D2]/85 transition hover:bg-[#3D2C22] hover:text-white disabled:opacity-35"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Exportar Excel</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full flex-1 flex-col gap-5 px-5 py-6 lg:px-8">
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
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#2A1E17]">
              Buscador de Prospectos
            </h2>

            {/* Segmented Control solo visible en desarrollo o si falta la API Key */}
            {(isDev || !hasGooglePlacesKey) && (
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
            )}
          </div>

          <form onSubmit={handleHunt} className="grid gap-2.5 md:grid-cols-12">
            <div className="md:col-span-4">
              <input
                type="text"
                required
                aria-label="Rubro o nicho"
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                placeholder="¿Qué rubro querés prospectar? ej. Clínicas dentales"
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
                placeholder="¿En qué ciudad o barrio? ej. Nueva Córdoba"
                className="w-full rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-3 py-2 text-sm text-[#2A1E17] placeholder-[#6B5649]/65 focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <CustomSelect
                value={countryCode}
                onChange={setCountryCode}
                size="md"
                ariaLabel="País para WhatsApp"
                options={[
                  { value: "54", label: "AR (+54)" },
                  { value: "52", label: "MX (+52)" },
                  { value: "34", label: "ES (+34)" },
                  { value: "57", label: "CO (+57)" },
                  { value: "56", label: "CL (+56)" },
                  { value: "598", label: "UY (+598)" },
                  { value: "1", label: "US (+1)" },
                ]}
              />
            </div>

            <div className="md:col-span-1">
              <input
                type="number"
                inputMode="numeric"
                aria-label="Cantidad de resultados"
                min={1}
                max={20}
                value={maxResults}
                onChange={(e) => setMaxResults(e.target.value)}
                placeholder="Cant."
                className="w-full rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-3 py-2 font-mono text-sm text-[#2A1E17] placeholder-[#6B5649]/65 focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={isHunting}
                className="flex h-full w-full items-center justify-center gap-2 rounded-md bg-[#FF5A4E] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#E6493D] disabled:opacity-60"
              >
                {isHunting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Cazar Leads
              </button>
            </div>
          </form>
        </section>

        {/* Área Principal de Datos (ocupa el resto del viewport) */}
        <section className="flex flex-1 flex-col rounded-lg border border-[#D6C3A8] bg-[#F7F0E4]">
          {/* Toolbar de vistas + búsqueda + filtros */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#D6C3A8] px-4 py-3">
            <div className="inline-flex rounded-md border border-[#D6C3A8] bg-[#EFE4D2] p-0.5">
              {(
                [
                  { key: "table", label: "Tabla", Icon: Table2 },
                  { key: "kanban", label: "Kanban", Icon: LayoutGrid },
                ] as const
              ).map(({ key, label, Icon }) => {
                const active = viewMode === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setViewMode(key)}
                    className={`relative inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? "text-[#EFE4D2]"
                        : "text-[#6B5649] hover:text-[#2A1E17]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="viewModeActivePill"
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-0 rounded bg-[#2A1E17]"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5" />
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
              <div className="relative min-w-[260px] flex-1 sm:max-w-md">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#6B5649]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrar por nombre, rubro o ciudad..."
                  className="w-full rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 py-1.5 pl-8 pr-3 text-xs text-[#2A1E17] placeholder-[#6B5649]/70 focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none"
                />
              </div>

              <CustomSelect
                value={minScore}
                onChange={setMinScore}
                ariaLabel="Filtrar por score mínimo"
                className="w-[126px]"
                options={[
                  { value: "0", label: "Score: Todos" },
                  { value: "50", label: "Score ≥ 50" },
                  { value: "70", label: "Score ≥ 70" },
                  { value: "85", label: "Score ≥ 85" },
                ]}
              />

              <CustomSelect
                value={crmFilter}
                onChange={setCrmFilter}
                ariaLabel="Filtrar por etapa CRM"
                className="w-[148px]"
                align="right"
                options={[
                  { value: "ALL", label: "Todas las etapas" },
                  ...CRM_STAGES.map((s) => ({
                    value: s.key,
                    label: s.label,
                    dotClass: s.dotClass,
                  })),
                ]}
              />

              {campaigns.length > 0 && (
                <CustomSelect
                  value={campaignFilter}
                  onChange={setCampaignFilter}
                  ariaLabel="Filtrar por campaña"
                  className="w-[175px]"
                  align="right"
                  options={[
                    { value: "ALL", label: "Todas las campañas" },
                    ...campaigns.map((c) => ({
                      value: c.id,
                      label: c.name,
                    })),
                  ]}
                />
              )}

              <button
                onClick={fetchWorkspaceData}
                disabled={isLoadingData}
                title="Recargar datos"
                className="inline-flex items-center justify-center rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 p-1.5 text-[#2A1E17] transition hover:border-[#2A1E17]/40 hover:bg-[#E4D4BC] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    isLoadingData ? "animate-spin text-[#FF5A4E]" : ""
                  }`}
                />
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
          {isLoadingData || isHunting || isBatchAuditing ? (
            <div className="bg-linen-grid flex flex-1 flex-col items-center justify-center gap-3 py-24">
              <div className="relative flex items-center justify-center">
                <span className="absolute h-14 w-14 animate-ping rounded-xl bg-[#FF5A4E]/20" />
                <div className="relative rounded-xl border border-[#D6C3A8] bg-[#F7F0E4] p-2 shadow-sm">
                  <LeadHunterLogo size={36} />
                </div>
              </div>
              <p className="font-mono text-xs font-medium tracking-wide text-[#2A1E17]">
                {activeOperationLabel}
              </p>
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
                <thead className="bg-[#2A1E17] text-[11px] font-semibold uppercase tracking-wider text-[#EFE4D2]/80">
                  <tr>
                    <th className="w-24 px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleSort("score")}
                        className={`inline-flex items-center gap-1 transition hover:text-white ${
                          sortBy === "score" ? "text-white" : ""
                        }`}
                      >
                        Score
                        <ArrowUpDown
                          className={`h-3 w-3 ${
                            sortBy === "score" ? "text-[#FF5A4E]" : ""
                          }`}
                        />
                      </button>
                    </th>
                    <th className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleSort("name")}
                          className={`inline-flex items-center gap-1 transition hover:text-white ${
                            sortBy === "name" ? "text-white" : ""
                          }`}
                        >
                          Negocio
                          <ArrowUpDown
                            className={`h-3 w-3 ${
                              sortBy === "name" ? "text-[#FF5A4E]" : ""
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSort("reviews")}
                          className={`inline-flex items-center gap-1 text-[10px] transition hover:text-white ${
                            sortBy === "reviews"
                              ? "text-white"
                              : "text-[#EFE4D2]/55"
                          }`}
                        >
                          Reseñas
                          <ArrowUpDown
                            className={`h-2.5 w-2.5 ${
                              sortBy === "reviews" ? "text-[#FF5A4E]" : ""
                            }`}
                          />
                        </button>
                      </div>
                    </th>
                    <th className="px-4 py-2.5">Presencia Web</th>
                    <th className="px-4 py-2.5">Contacto</th>
                    <th className="px-4 py-2.5">Etapa</th>
                    <th className="px-4 py-2.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6C3A8]/60">
                  {sortedLeads.map((lead) => {
                    const statusMeta = WEBSITE_STATUS_META[lead.website_status];
                    const isRowAuditing = auditingLeadId === lead.id;
                    const isHotScore = lead.lead_score >= 80;
                    return (
                      <tr
                        key={lead.id}
                        onClick={() => setSelectedLead(lead)}
                        className="group cursor-pointer border-l-2 border-l-transparent transition hover:border-l-[#FF5A4E] hover:bg-[#EFE4D2]/55"
                      >
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1">
                            <span
                              className={`font-mono text-sm font-bold tabular-nums leading-none ${
                                isHotScore ? "text-[#FF5A4E]" : "text-[#2A1E17]"
                              }`}
                            >
                              {lead.lead_score}
                            </span>
                            <div className="h-1 w-11 overflow-hidden rounded-full bg-[#E4D4BC]">
                              <div
                                className={`h-full rounded-full ${
                                  isHotScore ? "bg-[#FF5A4E]" : "bg-[#2A1E17]"
                                }`}
                                style={{ width: `${lead.lead_score}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#2A1E17] group-hover:text-[#000000]">
                            {lead.business_name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#6B5649]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3 shrink-0" />
                              {lead.niche} · {lead.city}
                            </span>
                            {lead.google_rating && (
                              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#2A1E17]/80">
                                <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                                {lead.google_rating} · {lead.google_reviews_count}{" "}
                                {lead.google_reviews_count === 1
                                  ? "reseña"
                                  : "reseñas"}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`inline-flex items-center gap-1.5 font-semibold ${statusMeta.textClass}`}
                            >
                              <span
                                className={`h-2 w-2 rounded-full ${statusMeta.dotClass}`}
                              />
                              {statusMeta.label}
                            </span>

                            {lead.has_ssl === false && lead.website_url && (
                              <span className="font-mono text-[10px] font-medium text-[#B53027]">
                                · Sin SSL
                              </span>
                            )}
                            {lead.has_ssl === true && (
                              <span className="font-mono text-[10px] font-medium text-emerald-800">
                                · HTTPS
                              </span>
                            )}
                            {lead.is_mobile_friendly === false && lead.website_url && (
                              <span className="font-mono text-[10px] font-medium text-orange-900">
                                · No mobile
                              </span>
                            )}
                          </div>
                          {lead.audit_notes && (
                            <p
                              className="mt-0.5 max-w-[260px] truncate text-[11px] text-[#6B5649]"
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
                              <span className="inline-flex w-fit items-center gap-1.5 font-mono text-[11px] font-medium text-[#2A1E17]">
                                <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                                {formatWhatsAppDisplay(lead.normalized_phone)}
                              </span>
                            ) : (
                              <span className="text-[#6B5649]/55">—</span>
                            )}
                            {lead.email ? (
                              <span className="inline-flex w-fit items-center gap-1.5 text-[11px] text-[#6B5649]">
                                <Mail className="h-3.5 w-3.5 text-[#6B5649]" />
                                {lead.email}
                              </span>
                            ) : (
                              <span className="text-[11px] text-[#6B5649]/50">
                                Sin correo
                              </span>
                            )}
                          </div>
                        </td>
                        <td
                          className="px-4 py-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <CustomSelect
                            value={lead.crm_status}
                            onChange={(val) =>
                              handleChangeCrmStatus(lead.id, val as CrmStatus)
                            }
                            ariaLabel="Etapa CRM del lead"
                            className="w-[132px]"
                            options={CRM_STAGES.map((s) => ({
                              value: s.key,
                              label: s.label,
                              dotClass: s.dotClass,
                            }))}
                          />
                        </td>
                        <td
                          className="px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedLead(lead)}
                              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/70 px-2.5 py-1 text-xs font-semibold text-[#2A1E17] transition group-hover:border-[#FF5A4E] group-hover:bg-[#FF5A4E] group-hover:text-white"
                            >
                              <Send className="h-3 w-3" />
                              Contactar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSingleAudit(lead.id)}
                              disabled={isRowAuditing}
                              title="Analizar web y buscar correo"
                              className="inline-flex items-center justify-center rounded-md border border-transparent p-1.5 text-[#6B5649] transition hover:border-[#D6C3A8] hover:bg-[#EFE4D2] hover:text-[#2A1E17] disabled:opacity-50"
                            >
                              {isRowAuditing ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF5A4E]" />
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

      {/* Footer Minimalista tipo Status Bar SaaS */}
      <footer className="mt-auto border-t border-[#D6C3A8] bg-[#E8D9C3]/80">
        <div className="mx-auto flex w-full flex-wrap items-center justify-between gap-3 px-5 py-2.5 text-[11px] text-[#6B5649] lg:px-8">
          <div className="flex items-center gap-2">
            <LeadHunterLogo size={16} />
            <span className="font-semibold text-[#2A1E17]">LeadHunter</span>
            <span className="font-mono text-[10px] text-[#6B5649]/80">v1.0</span>
            <span>·</span>
            <span className="font-mono tabular-nums">
              {leads.length} prospectos · {opportunityCount} oportunidades
            </span>
          </div>

          <div className="flex items-center gap-1">
            <span>Desarrollado por</span>
            <a
              href={agencyUrl}
              target="_blank"
              rel="noreferrer"
              className="font-bold text-[#2A1E17] underline decoration-[#FF5A4E]/70 underline-offset-2 transition hover:text-[#FF5A4E]"
            >
              WaveFrame Studio
            </a>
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

      {/* Toast flotante discreto (sin layout shift, auto-cierre 5s) */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="workspace-toast"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-12 right-5 z-50 flex max-w-sm items-start gap-3 rounded-lg border border-[#3D2C22] bg-[#2A1E17] px-4 py-3 text-[#EFE4D2] shadow-xl"
          >
            {toast.type === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5A4E]" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FF5A4E]" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white">{toast.title}</p>
              {toast.detail && (
                <p className="mt-0.5 text-[11px] text-[#EFE4D2]/75">
                  {toast.detail}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Cerrar notificación"
              className="rounded p-0.5 text-[#EFE4D2]/55 transition hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
