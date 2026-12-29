"use client";

import { useState, useEffect } from "react";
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
} from "lucide-react";
import type { CrmStatus, Lead, OutreachLog } from "@/types/lead";
import { CRM_STAGES, WEBSITE_STATUS_META } from "@/lib/crm/constants";

interface Props {
  lead: Lead | null;
  onClose: () => void;
  onLeadUpdated: (lead: Lead) => void;
  onLeadDeleted: (leadId: string) => void;
}

export function LeadDetailDrawer({
  lead,
  onClose,
  onLeadUpdated,
  onLeadDeleted,
}: Props) {
  const [crmStatus, setCrmStatus] = useState<CrmStatus>("NEW");
  const [email, setEmail] = useState("");
  const [phoneRaw, setPhoneRaw] = useState("");
  const [notes, setNotes] = useState("");
  const [logs, setLogs] = useState<OutreachLog[]>([]);

  const [isSaving, setIsSaving] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!lead) return;
    setCrmStatus(lead.crm_status);
    setEmail(lead.email ?? "");
    setPhoneRaw(lead.phone_raw ?? "");
    setNotes(lead.notes ?? "");
    setConfirmDelete(false);
    setFeedback(null);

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

  if (!lead) return null;

  const webMeta = WEBSITE_STATUS_META[lead.website_status];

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
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-zinc-800 bg-zinc-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-zinc-800 px-6 py-4">
          <div className="min-w-0 pr-4">
            <div className="flex items-center gap-2">
              <span
                className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                  lead.lead_score >= 75
                    ? "bg-emerald-500/20 text-emerald-400"
                    : lead.lead_score >= 50
                      ? "bg-amber-500/20 text-amber-300"
                      : "bg-zinc-800 text-zinc-400"
                }`}
              >
                Score {lead.lead_score}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${webMeta.badgeClass}`}
              >
                <Globe className="h-3 w-3" />
                {webMeta.label}
              </span>
            </div>
            <h2 className="mt-2 truncate text-lg font-bold text-white">
              {lead.business_name}
            </h2>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-zinc-400">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {lead.address || `${lead.niche} • ${lead.city}`}
              </span>
            </p>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Quick Links */}
          <div className="flex flex-wrap gap-2">
            {lead.normalized_phone && (
              <a
                href={`https://wa.me/${lead.normalized_phone}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-400 ring-1 ring-emerald-500/30 hover:bg-emerald-500/25"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp (+{lead.normalized_phone})
              </a>
            )}
            {lead.email && (
              <a
                href={`mailto:${lead.email}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-300 ring-1 ring-violet-500/30 hover:bg-violet-500/25"
              >
                <Mail className="h-3.5 w-3.5" />
                {lead.email}
              </a>
            )}
            {lead.google_maps_url && (
              <a
                href={lead.google_maps_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Ver en Maps
              </a>
            )}
          </div>

          {/* Diagnóstico Técnico */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
                Diagnóstico Digital
              </h3>
              <button
                type="button"
                onClick={handleReAudit}
                disabled={isAuditing}
                className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 hover:text-violet-200 disabled:opacity-50"
              >
                {isAuditing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ScanSearch className="h-3.5 w-3.5" />
                )}
                Re-auditar
              </button>
            </div>

            <p className="mt-2 text-xs text-zinc-300">
              {lead.audit_notes || "Sin diagnóstico registrado todavía."}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
              {lead.google_rating && (
                <span className="inline-flex items-center gap-1 rounded bg-zinc-800 px-2 py-0.5 text-zinc-200">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {lead.google_rating} ({lead.google_reviews_count} reseñas)
                </span>
              )}
              {lead.has_ssl === true && (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2 py-0.5 text-emerald-400">
                  <ShieldCheck className="h-3 w-3" /> HTTPS OK
                </span>
              )}
              {lead.has_ssl === false && (
                <span className="inline-flex items-center gap-1 rounded bg-red-500/15 px-2 py-0.5 text-red-300">
                  <ShieldAlert className="h-3 w-3" /> Sin SSL
                </span>
              )}
              {lead.is_mobile_friendly === false && (
                <span className="inline-flex items-center gap-1 rounded bg-orange-500/15 px-2 py-0.5 text-orange-300">
                  <Smartphone className="h-3 w-3" /> No Mobile
                </span>
              )}
            </div>

            {lead.website_url && (
              <a
                href={lead.website_url}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex max-w-full items-center gap-1 truncate text-xs text-sky-400 hover:underline"
              >
                <Globe className="h-3 w-3 shrink-0" />
                <span className="truncate">{lead.website_url}</span>
              </a>
            )}
          </div>

          {/* Formulario de edición CRM */}
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Etapa en el Pipeline CRM
              </label>
              <select
                value={crmStatus}
                onChange={(e) => setCrmStatus(e.target.value as CrmStatus)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                {CRM_STAGES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Teléfono / WhatsApp
                </label>
                <input
                  type="text"
                  value={phoneRaw}
                  onChange={(e) => setPhoneRaw(e.target.value)}
                  placeholder="+54 9 11 ..."
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-300">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contacto@negocio.com"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Notas comerciales / Seguimiento
              </label>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ej: Hablé con el dueño, le interesa landing + turnos online. Volver a escribir el jueves..."
                className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {feedback && (
              <p className="text-xs font-medium text-emerald-400">{feedback}</p>
            )}

            <div className="flex items-center justify-between pt-1">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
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
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-red-400 hover:bg-red-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-300 ring-1 ring-red-500/40 hover:bg-red-500/30"
                >
                  {isDeleting ? "Eliminando..." : "¿Confirmar borrado?"}
                </button>
              )}
            </div>
          </form>

          {/* Historial de Outreach */}
          <div className="border-t border-zinc-800 pt-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-400">
              <Clock className="h-3.5 w-3.5" />
              Historial de Contacto ({logs.length})
            </h3>
            {logs.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Aún no registraste mensajes enviados a este lead.
              </p>
            ) : (
              <div className="space-y-2">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between text-zinc-400">
                      <span className="font-semibold text-zinc-200">
                        {log.channel}
                      </span>
                      <span>
                        {new Date(log.created_at).toLocaleString("es-AR")}
                      </span>
                    </div>
                    {log.message_sent && (
                      <p className="mt-1 whitespace-pre-wrap text-zinc-300">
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
