"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import {
  X,
  Globe,
  MessageCircle,
  Mail,
  Star,
  MapPin,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  Smartphone,
  ScanSearch,
  Save,
  Trash2,
  Loader2,
  Clock,
  Send,
  Copy,
  Check,
} from "lucide-react";
import type { CrmStatus, Lead, OutreachLog, Template } from "@/types/lead";
import { CRM_STAGES, WEBSITE_STATUS_META } from "@/lib/crm/constants";
import {
  buildMailtoUrl,
  interpolateTemplate,
} from "@/lib/outreach/interpolate";
import { buildWhatsAppUrl } from "@/lib/hunter/phone";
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

  useEffect(() => {
    const el = outreachTextareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(100, el.scrollHeight)}px`;
  }, [messageText, lead]);

  const channelTemplates = useMemo(
    () => templates.filter((t) => t.channel === outreachChannel),
    [templates, outreachChannel]
  );

  useEffect(() => {
    if (!lead) return;
    setCrmStatus(lead.crm_status);
    setEmail(lead.email ?? "");
    setPhoneRaw(lead.phone_raw ?? "");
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
          "Hola {{nombre}}! Vi su negocio de {{rubro}} en {{ciudad}} y noté que {{diagnostico}}. ¿Podemos charlar?",
          lead
        )
      );
      setEmailSubject(
        interpolateTemplate("Propuesta web para {{nombre}}", lead)
      );
    }
  }, [lead, outreachChannel, channelTemplates]);

  if (!lead) return null;

  const webMeta = WEBSITE_STATUS_META[lead.website_status];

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
        setFeedback(
          `Contacto por ${outreachChannel} registrado y lead movido a "${(data.lead as Lead).crm_status}".`
        );
      } else {
        setFeedback(data.error || "Error registrando el contacto.");
      }
    } catch {
      setFeedback("Error de red registrando contacto.");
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
      setFeedback("Cambios guardados y score actualizado.");
    } catch {
      setFeedback("Error de red al guardar.");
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
        setFeedback("Auditoría técnica completada.");
      } else {
        setFeedback(data.error || "Error al auditar.");
      }
    } catch {
      setFeedback("Error de red al auditar.");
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
    <div className="fixed inset-0 z-50 flex justify-end bg-[#2A1E17]/55 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-[#2A1E17]/20 bg-[#EFE4D2] shadow-2xl">
        {/* Header (30% Espresso Bark) */}
        <div className="flex items-start justify-between bg-[#2A1E17] px-6 py-4 text-[#EFE4D2]">
          <div className="min-w-0 pr-4">
            <div className="flex items-center gap-2">
              <span
                className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                  lead.lead_score >= 75
                    ? "bg-[#FF5A4E] text-white"
                    : "bg-[#3D2C22] text-[#EFE4D2]"
                }`}
              >
                Score {lead.lead_score}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#3D2C22] px-2.5 py-0.5 text-[11px] font-medium text-[#EFE4D2]">
                <Globe className="h-3 w-3 text-[#FF5A4E]" />
                {webMeta.label}
              </span>
            </div>
            <h2 className="mt-2 truncate text-lg font-bold text-white">
              {lead.business_name}
            </h2>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-[#EFE4D2]/75">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FF5A4E]" />
              <span className="truncate">
                {lead.address || `${lead.niche} • ${lead.city}`}
              </span>
            </p>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#EFE4D2]/75 hover:bg-[#3D2C22] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body (60% Desert Linen) */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {feedback && (
            <div className="rounded-lg border border-[#2A1E17]/20 bg-[#2A1E17] px-3.5 py-2 text-xs font-medium text-[#EFE4D2]">
              {feedback}
            </div>
          )}

          {/* Centro de Outreach 1-Click */}
          <div className="rounded-xl border border-[#D8C6AC] bg-[#F7F0E4] p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#2A1E17]">
                <Send className="h-3.5 w-3.5 text-[#FF5A4E]" />
                Outreach 1-Click
              </h3>
              <div className="flex rounded-lg border border-[#D8C6AC] bg-[#EFE4D2] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setOutreachChannel("WHATSAPP")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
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
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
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
                  placeholder="Asunto del email..."
                  className="w-full rounded-lg border border-[#D8C6AC] bg-[#EFE4D2]/70 px-3 py-1.5 text-xs text-[#2A1E17] focus:border-[#FF5A4E] focus:outline-none"
                />
              )}

              <textarea
                ref={outreachTextareaRef}
                rows={4}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                className="w-full resize-none overflow-hidden rounded-lg border border-[#D8C6AC] bg-[#EFE4D2]/70 px-3 py-2 text-xs leading-relaxed text-[#2A1E17] focus:border-[#FF5A4E] focus:outline-none"
              />

              <div className="flex flex-wrap items-center gap-2">
                {outreachChannel === "WHATSAPP" ? (
                  <button
                    type="button"
                    disabled={!lead.normalized_phone || isSendingOutreach}
                    onClick={() => handleSendOutreach(true)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#FF5A4E] px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#E6493D] disabled:opacity-40"
                  >
                    {isSendingOutreach ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <MessageCircle className="h-3.5 w-3.5" />
                    )}
                    {lead.normalized_phone
                      ? `Abrir WhatsApp (+${lead.normalized_phone})`
                      : "Sin número de WhatsApp"}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!lead.email || isSendingOutreach}
                    onClick={() => handleSendOutreach(true)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#FF5A4E] px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#E6493D] disabled:opacity-40"
                  >
                    {isSendingOutreach ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Mail className="h-3.5 w-3.5" />
                    )}
                    {lead.email
                      ? `Enviar Email (${lead.email})`
                      : "Sin email registrado"}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyMessage}
                  title="Copiar mensaje al portapapeles"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#2A1E17]/25 bg-[#EFE4D2] px-3 py-2 text-xs font-medium text-[#2A1E17] hover:bg-[#E4D4BC]"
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
          </div>

          {/* Diagnóstico Técnico */}
          <div className="rounded-xl border border-[#D8C6AC] bg-[#F7F0E4] p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[#6B5649]">
                Diagnóstico Digital
              </h3>
              <div className="flex items-center gap-3">
                {lead.google_maps_url && (
                  <a
                    href={lead.google_maps_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#6B5649] hover:text-[#2A1E17]"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Maps
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleReAudit}
                  disabled={isAuditing}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF5A4E] hover:underline disabled:opacity-50"
                >
                  {isAuditing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ScanSearch className="h-3.5 w-3.5" />
                  )}
                  Re-auditar
                </button>
              </div>
            </div>

            <p className="mt-2 text-xs text-[#2A1E17]">
              {lead.audit_notes || "Sin diagnóstico registrado todavía."}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
              {lead.google_rating && (
                <span className="inline-flex items-center gap-1 rounded bg-[#EFE4D2] px-2 py-0.5 font-medium text-[#2A1E17]">
                  <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                  {lead.google_rating} ({lead.google_reviews_count} reseñas)
                </span>
              )}
              {lead.has_ssl === true && (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-600/15 px-2 py-0.5 font-medium text-emerald-900">
                  <ShieldCheck className="h-3 w-3" /> HTTPS OK
                </span>
              )}
              {lead.has_ssl === false && (
                <span className="inline-flex items-center gap-1 rounded bg-[#FF5A4E]/15 px-2 py-0.5 font-medium text-[#B53027]">
                  <ShieldAlert className="h-3 w-3" /> Sin SSL
                </span>
              )}
              {lead.is_mobile_friendly === false && (
                <span className="inline-flex items-center gap-1 rounded bg-orange-500/20 px-2 py-0.5 font-medium text-orange-950">
                  <Smartphone className="h-3 w-3" /> No Mobile
                </span>
              )}
            </div>

            {lead.website_url && (
              <a
                href={lead.website_url}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex max-w-full items-center gap-1 truncate text-xs font-medium text-[#2A1E17] underline decoration-[#FF5A4E]/60 hover:text-[#FF5A4E]"
              >
                <Globe className="h-3 w-3 shrink-0" />
                <span className="truncate">{lead.website_url}</span>
              </a>
            )}
          </div>

          {/* Formulario de edición CRM */}
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#2A1E17]">
                Etapa en el Pipeline CRM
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
                ariaLabel="Etapa en el Pipeline CRM"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A1E17]">
                  Teléfono / WhatsApp
                </label>
                <input
                  type="text"
                  value={phoneRaw}
                  onChange={(e) => setPhoneRaw(e.target.value)}
                  placeholder="+54 9 11 ..."
                  className="w-full rounded-lg border border-[#D8C6AC] bg-[#F7F0E4] px-3 py-2 text-sm text-[#2A1E17] focus:border-[#FF5A4E] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A1E17]">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contacto@negocio.com"
                  className="w-full rounded-lg border border-[#D8C6AC] bg-[#F7F0E4] px-3 py-2 text-sm text-[#2A1E17] focus:border-[#FF5A4E] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#2A1E17]">
                Notas comerciales / Seguimiento
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ej: Hablé con el dueño, le interesa landing + turnos online..."
                className="w-full rounded-lg border border-[#D8C6AC] bg-[#F7F0E4] px-3 py-2 text-sm text-[#2A1E17] placeholder-[#6B5649]/60 focus:border-[#FF5A4E] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2A1E17] px-4 py-2 text-xs font-semibold text-[#EFE4D2] transition hover:bg-[#3D2C22] disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Guardar datos
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#B53027] hover:bg-[#FF5A4E]/15"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#FF5A4E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E6493D]"
                >
                  {isDeleting ? "Eliminando..." : "¿Confirmar borrado?"}
                </button>
              )}
            </div>
          </form>

          {/* Historial de Outreach */}
          <div className="border-t border-[#D8C6AC] pt-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#6B5649]">
              <Clock className="h-3.5 w-3.5" />
              Historial de Contacto ({logs.length})
            </h3>
            {logs.length === 0 ? (
              <p className="text-xs text-[#6B5649]">
                Aún no registraste mensajes enviados a este lead.
              </p>
            ) : (
              <div className="space-y-2">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border border-[#D8C6AC] bg-[#F7F0E4] p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between text-[#6B5649]">
                      <span className="font-bold text-[#2A1E17]">
                        {log.channel}
                      </span>
                      <span>
                        {new Date(log.created_at).toLocaleString("es-AR")}
                      </span>
                    </div>
                    {log.message_sent && (
                      <p className="mt-1 whitespace-pre-wrap text-[#2A1E17]/90">
                        {log.message_sent}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
