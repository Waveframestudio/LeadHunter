"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Globe,
  MessageCircle,
  Mail,
  Star,
  MapPin,
  ExternalLink,
  ScanSearch,
  Save,
  Trash2,
  Loader2,
  Clock,
  Copy,
  Check,
} from "lucide-react";
import type { CrmStatus, Lead, OutreachLog, Template } from "@/types/lead";
import { CRM_STAGES, WEBSITE_STATUS_META } from "@/lib/crm/constants";
import {
  buildMailtoUrl,
  interpolateTemplate,
} from "@/lib/outreach/interpolate";
import {
  buildWhatsAppUrl,
  formatWhatsAppDisplay,
} from "@/lib/hunter/phone";
import { CustomSelect } from "./CustomSelect";

interface Props {
  lead: Lead | null;
  templates: Template[];
  onClose: () => void;
  onLeadUpdated: (lead: Lead) => void;
  onLeadDeleted: (leadId: string) => void;
}

export function LeadDetailDrawer({
  lead,
  templates,
  onClose,
  onLeadUpdated,
  onLeadDeleted,
}: Props) {
  const [crmStatus, setCrmStatus] = useState<CrmStatus>("NEW");
  const [email, setEmail] = useState("");
  const [phoneRaw, setPhoneRaw] = useState("");
  const [notes, setNotes] = useState("");
  const [logs, setLogs] = useState<OutreachLog[]>([]);

  const [outreachChannel, setOutreachChannel] = useState<"WHATSAPP" | "EMAIL">(
    "WHATSAPP"
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [emailSubject, setEmailSubject] = useState("");
  const [messageText, setMessageText] = useState("");
  const [isSendingOutreach, setIsSendingOutreach] = useState(false);
  const [copied, setCopied] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const outreachTextareaRef = useRef<HTMLTextAreaElement>(null);
  const notesTextareaRef = useRef<HTMLTextAreaElement>(null);

  const channelTemplates = useMemo(
    () => templates.filter((t) => t.channel === outreachChannel),
    [templates, outreachChannel]
  );

  // Bloquear scroll del body y cerrar con Escape mientras el sidebar esté abierto
  useEffect(() => {
    if (!lead) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [lead, onClose]);

  // Auto-grow del mensaje
  useEffect(() => {
    const el = outreachTextareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(110, el.scrollHeight)}px`;
  }, [messageText, lead]);

  // Auto-grow de notas
  useEffect(() => {
    const el = notesTextareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(76, el.scrollHeight)}px`;
  }, [notes, lead]);

  // Cargar datos del lead
  useEffect(() => {
    if (!lead) return;
    setCrmStatus(lead.crm_status);
    setEmail(lead.email ?? "");
    setPhoneRaw(
      formatWhatsAppDisplay(lead.normalized_phone || lead.phone_raw || "")
    );
    setNotes(lead.notes ?? "");
    setConfirmDelete(false);
    setFeedback(null);
    setOutreachChannel(lead.has_whatsapp ? "WHATSAPP" : "EMAIL");

    let cancelled = false;
    fetch(`/api/leads/${lead.id}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data.logs)) {
          setLogs(data.logs);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [lead]);

  // Cargar plantilla por defecto del canal
  useEffect(() => {
    if (!lead) return;
    const defaultTpl =
      channelTemplates.find((t) => t.is_default) ?? channelTemplates[0];
    if (defaultTpl) {
      setSelectedTemplateId(defaultTpl.id);
      setMessageText(interpolateTemplate(defaultTpl.body, lead));
      setEmailSubject(
        defaultTpl.subject ? interpolateTemplate(defaultTpl.subject, lead) : ""
      );
    } else {
      setSelectedTemplateId("");
      setMessageText(
        interpolateTemplate(
          "Hola {{nombre}}, ¿cómo andan? Vi su negocio de {{rubro}} en {{ciudad}} y noté que {{diagnostico}}.",
          lead
        )
      );
      setEmailSubject(
        interpolateTemplate("Consulta rápida sobre {{nombre}}", lead)
      );
    }
  }, [lead, outreachChannel, channelTemplates]);

  const webMeta = lead ? WEBSITE_STATUS_META[lead.website_status] : null;

  function handleTemplateChange(templateId: string) {
    setSelectedTemplateId(templateId);
    if (!lead) return;
    const tpl = channelTemplates.find((t) => t.id === templateId);
    if (tpl) {
      setMessageText(interpolateTemplate(tpl.body, lead));
      setEmailSubject(
        tpl.subject ? interpolateTemplate(tpl.subject, lead) : ""
      );
    }
  }

  async function handleSendOutreach(openExternal: boolean) {
    if (!lead || !messageText.trim()) return;
    setIsSendingOutreach(true);
    setFeedback(null);

    try {
      if (openExternal) {
        if (outreachChannel === "WHATSAPP" && lead.normalized_phone) {
          const waUrl = buildWhatsAppUrl(lead.normalized_phone, messageText);
          window.open(waUrl, "_blank", "noopener,noreferrer");
        } else if (outreachChannel === "EMAIL" && lead.email) {
          const mailtoUrl = buildMailtoUrl(lead.email, emailSubject, messageText);
          window.open(mailtoUrl, "_blank", "noopener,noreferrer");
        }
      }

      const res = await fetch(`/api/leads/${lead.id}/outreach`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: outreachChannel,
          templateId: selectedTemplateId || null,
          messageSent:
            outreachChannel === "EMAIL" && emailSubject
              ? `[Asunto: ${emailSubject}]\n${messageText}`
              : messageText,
          markAsContacted: true,
        }),
      });

      const data = await res.json();
      if (res.ok && data.lead) {
        onLeadUpdated(data.lead as Lead);
        setCrmStatus((data.lead as Lead).crm_status);
        if (data.log) {
          setLogs((prev) => [data.log as OutreachLog, ...prev]);
        }
        setFeedback("Contacto registrado en el historial.");
      } else {
        setFeedback(data.error || "No se pudo registrar el contacto.");
      }
    } catch {
      setFeedback("Error de conexión al registrar contacto.");
    } finally {
      setIsSendingOutreach(false);
    }
  }

  async function handleCopyMessage() {
    const content =
      outreachChannel === "EMAIL" && emailSubject
        ? `Asunto: ${emailSubject}\n\n${messageText}`
        : messageText;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!lead) return;
    setIsSaving(true);
    setFeedback(null);

    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          crm_status: crmStatus,
          email: email.trim() || null,
          phone_raw: phoneRaw.trim() || null,
          notes: notes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Error guardando cambios.");
        return;
      }
      onLeadUpdated(data.lead as Lead);
      setFeedback("Cambios guardados.");
      setTimeout(() => setFeedback(null), 2500);
    } catch {
      setFeedback("Error de conexión al guardar.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleReAudit() {
    if (!lead) return;
    setIsAuditing(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}/audit`, { method: "POST" });
      const data = await res.json();
      if (res.ok && data.lead) {
        onLeadUpdated(data.lead as Lead);
        setEmail((data.lead as Lead).email ?? "");
        setFeedback("Análisis actualizado.");
        setTimeout(() => setFeedback(null), 2500);
      } else {
        setFeedback(data.error || "Error al analizar.");
      }
    } catch {
      setFeedback("Error de conexión al analizar.");
    } finally {
      setIsAuditing(false);
    }
  }

  async function handleDelete() {
    if (!lead) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}`, { method: "DELETE" });
      if (res.ok) {
        onLeadDeleted(lead.id);
        onClose();
      }
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <AnimatePresence>
      {lead && webMeta && (
        <motion.div
          key="lead-drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex justify-end bg-[#2A1E17]/55 backdrop-blur-xs"
        >
          <motion.aside
            key="lead-drawer-panel"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.21, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-[540px] flex-col border-l border-[#2A1E17]/20 bg-[#F7F0E4] shadow-2xl"
          >
        {/* Header Editorial — Espresso Bark (#2A1E17) */}
        <div className="flex items-start justify-between bg-[#2A1E17] px-6 py-4 text-[#EFE4D2]">
          <div className="min-w-0 pr-4">
            <div className="flex items-center gap-3 text-[11px]">
              <span className="font-mono font-bold tabular-nums text-[#FF5A4E]">
                Score {lead.lead_score}
              </span>
              <span className="text-[#EFE4D2]/30">·</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#EFE4D2]/85">
                <span className={`h-1.5 w-1.5 rounded-full ${webMeta.dotClass}`} />
                {webMeta.label}
              </span>
            </div>
            <h2 className="mt-1.5 truncate text-lg font-bold tracking-tight text-white">
              {lead.business_name}
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#EFE4D2]/70">
              <MapPin className="h-3 w-3 shrink-0 text-[#EFE4D2]/50" />
              <span className="truncate">
                {lead.address || `${lead.niche} · ${lead.city}`}
              </span>
            </p>
          </div>

          <button
            onClick={onClose}
            aria-label="Cerrar panel"
            className="rounded-md p-1.5 text-[#EFE4D2]/70 transition hover:bg-[#3D2C22] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Cuerpo con divisiones limpias de 1px (sin tarjetas apiladas) */}
        <div className="flex-1 divide-y divide-[#D6C3A8] overflow-y-auto">
          {feedback && (
            <div className="bg-[#2A1E17]/95 px-6 py-2 text-xs font-medium text-[#EFE4D2]">
              {feedback}
            </div>
          )}

          {/* Sección 1: Mensaje Directo */}
          <section className="px-6 py-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#6B5649]">
                Mensaje directo
              </h3>
              <div className="inline-flex rounded-md border border-[#D6C3A8] bg-[#EFE4D2] p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setOutreachChannel("WHATSAPP")}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 transition ${
                    outreachChannel === "WHATSAPP"
                      ? "bg-[#2A1E17] text-[#EFE4D2]"
                      : "text-[#6B5649] hover:text-[#2A1E17]"
                  }`}
                >
                  <MessageCircle className="h-3 w-3" />
                  WhatsApp
                </button>
                <button
                  type="button"
                  onClick={() => setOutreachChannel("EMAIL")}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 transition ${
                    outreachChannel === "EMAIL"
                      ? "bg-[#2A1E17] text-[#EFE4D2]"
                      : "text-[#6B5649] hover:text-[#2A1E17]"
                  }`}
                >
                  <Mail className="h-3 w-3" />
                  Email
                </button>
              </div>
            </div>

            <div className="mt-3 space-y-2.5">
              {channelTemplates.length > 0 && (
                <CustomSelect
                  value={selectedTemplateId}
                  onChange={handleTemplateChange}
                  options={channelTemplates.map((t) => ({
                    value: t.id,
                    label: t.name,
                  }))}
                  ariaLabel="Seleccionar plantilla"
                />
              )}

              {outreachChannel === "EMAIL" && (
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  placeholder="Asunto del correo..."
                  className="w-full rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-3 py-1.5 text-xs text-[#2A1E17] focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none"
                />
              )}

              <textarea
                ref={outreachTextareaRef}
                rows={4}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                className="w-full resize-none overflow-hidden rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-3.5 py-2.5 text-xs leading-relaxed text-[#2A1E17] focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none"
              />

              <div className="flex items-center gap-2 pt-0.5">
                {outreachChannel === "WHATSAPP" ? (
                  <button
                    type="button"
                    disabled={!lead.normalized_phone || isSendingOutreach}
                    onClick={() => handleSendOutreach(true)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#FF5A4E] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#E6493D] disabled:opacity-40"
                  >
                    {isSendingOutreach ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <MessageCircle className="h-3.5 w-3.5" />
                    )}
                    {lead.normalized_phone
                      ? `Enviar por WhatsApp`
                      : "Sin número de WhatsApp"}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!lead.email || isSendingOutreach}
                    onClick={() => handleSendOutreach(true)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#FF5A4E] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#E6493D] disabled:opacity-40"
                  >
                    {isSendingOutreach ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Mail className="h-3.5 w-3.5" />
                    )}
                    {lead.email ? `Enviar correo` : "Sin correo registrado"}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyMessage}
                  title="Copiar mensaje al portapapeles"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/70 px-3 py-2 text-xs font-medium text-[#2A1E17] transition hover:border-[#2A1E17]/40 hover:bg-[#E4D4BC]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>

          {/* Sección 2: Diagnóstico Web (limpio, sin cápsulas pastel) */}
          <section className="px-6 py-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#6B5649]">
                Presencia digital
              </h3>
              <div className="flex items-center gap-3 text-xs">
                {lead.google_maps_url && (
                  <a
                    href={lead.google_maps_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#6B5649] transition hover:text-[#2A1E17]"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Maps
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleReAudit}
                  disabled={isAuditing}
                  className="inline-flex items-center gap-1 font-semibold text-[#2A1E17] transition hover:text-[#FF5A4E] disabled:opacity-50"
                >
                  {isAuditing ? (
                    <Loader2 className="h-3 w-3 animate-spin text-[#FF5A4E]" />
                  ) : (
                    <ScanSearch className="h-3 w-3 text-[#FF5A4E]" />
                  )}
                  Analizar web
                </button>
              </div>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[#2A1E17]">
              {lead.audit_notes || "Sin análisis registrado todavía."}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#6B5649]">
              {lead.google_rating && (
                <span className="inline-flex items-center gap-1 font-mono font-medium text-[#2A1E17]">
                  <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                  {lead.google_rating} · {lead.google_reviews_count}{" "}
                  {lead.google_reviews_count === 1 ? "reseña" : "reseñas"}
                </span>
              )}
              {lead.website_url && lead.has_ssl === true && (
                <span className="font-mono text-emerald-800">· HTTPS</span>
              )}
              {lead.website_url && lead.has_ssl === false && (
                <span className="font-mono font-medium text-[#B53027]">
                  · Sin SSL
                </span>
              )}
              {lead.website_url && lead.is_mobile_friendly === false && (
                <span className="font-mono font-medium text-orange-900">
                  · No mobile
                </span>
              )}
            </div>

            {lead.website_url && (
              <a
                href={lead.website_url}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex max-w-full items-center gap-1.5 truncate text-xs font-medium text-[#2A1E17] underline decoration-[#D6C3A8] underline-offset-2 transition hover:decoration-[#FF5A4E]"
              >
                <Globe className="h-3 w-3 shrink-0 text-[#6B5649]" />
                <span className="truncate">{lead.website_url}</span>
              </a>
            )}
          </section>

          {/* Sección 3: Datos y Seguimiento */}
          <form onSubmit={handleSave} className="space-y-3.5 px-6 py-5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#6B5649]">
              Ficha del prospecto
            </h3>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#2A1E17]">
                Etapa
              </label>
              <CustomSelect
                value={crmStatus}
                onChange={(val) => setCrmStatus(val as CrmStatus)}
                size="md"
                options={CRM_STAGES.map((s) => ({
                  value: s.key,
                  label: s.label,
                  dotClass: s.dotClass,
                }))}
                ariaLabel="Etapa"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A1E17]">
                  WhatsApp
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  value={phoneRaw}
                  onChange={(e) =>
                    setPhoneRaw(formatWhatsAppDisplay(e.target.value))
                  }
                  placeholder="+54 9 11 4821-3301"
                  className="w-full rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-3 py-2 font-mono text-xs text-[#2A1E17] focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A1E17]">
                  Correo
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nombre@empresa.com"
                  className="w-full rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-3 py-2 text-xs text-[#2A1E17] focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#2A1E17]">
                Notas
              </label>
              <textarea
                ref={notesTextareaRef}
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Anotá acuerdos, presupuesto o fecha de próximo seguimiento..."
                className="w-full resize-none overflow-hidden rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-3 py-2 text-xs leading-relaxed text-[#2A1E17] placeholder-[#6B5649]/60 focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#2A1E17] px-3.5 py-2 text-xs font-semibold text-[#EFE4D2] transition hover:bg-[#3D2C22] disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Guardar cambios
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#B53027] transition hover:bg-[#FF5A4E]/12"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className="rounded-md bg-[#FF5A4E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E6493D]"
                  >
                    {isDeleting ? "Eliminando..." : "¿Confirmar?"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-1.5 py-1.5 text-xs text-[#6B5649] hover:text-[#2A1E17]"
                  >
                    Cancelar
                  </button>
                </div>
              )}
            </div>
          </form>

          {/* Sección 4: Historial */}
          <section className="px-6 py-5">
            <h3 className="mb-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6B5649]">
              <Clock className="h-3.5 w-3.5" />
              Historial ({logs.length})
            </h3>
            {logs.length === 0 ? (
              <p className="text-xs text-[#6B5649]">
                Todavía no registraste contactos con este prospecto.
              </p>
            ) : (
              <div className="space-y-2.5">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="border-l-2 border-[#D6C3A8] pl-3 text-xs"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[#6B5649]">
                      <span className="font-semibold text-[#2A1E17]">
                        {log.channel === "WHATSAPP" ? "WhatsApp" : log.channel === "EMAIL" ? "Correo" : log.channel}
                      </span>
                      <span className="font-mono text-[10px]">
                        {new Date(log.created_at).toLocaleString("es-AR")}
                      </span>
                    </div>
                    {log.message_sent && (
                      <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#2A1E17]/85">
                        {log.message_sent}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
