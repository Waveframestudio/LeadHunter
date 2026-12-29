"use client";

import { useState } from "react";
import { Globe, Mail, MessageCircle, Star, GripVertical } from "lucide-react";
import type { CrmStatus, Lead } from "@/types/lead";
import { CRM_STAGES, WEBSITE_STATUS_META } from "@/lib/crm/constants";

interface Props {
  leads: Lead[];
  onSelectLead: (lead: Lead) => void;
  onChangeStatus: (leadId: string, newStatus: CrmStatus) => Promise<void>;
}

export function LeadKanban({ leads, onSelectLead, onChangeStatus }: Props) {
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<CrmStatus | null>(null);

  function handleDragStart(e: React.DragEvent, leadId: string) {
    setDraggedLeadId(leadId);
    e.dataTransfer.setData("text/plain", leadId);
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragOver(e: React.DragEvent, stage: CrmStatus) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverStage !== stage) setDragOverStage(stage);
  }

  async function handleDrop(e: React.DragEvent, targetStage: CrmStatus) {
    e.preventDefault();
    const leadId = e.dataTransfer.getData("text/plain") || draggedLeadId;
    setDraggedLeadId(null);
    setDragOverStage(null);

    if (!leadId) return;
    const current = leads.find((l) => l.id === leadId);
    if (!current || current.crm_status === targetStage) return;

    await onChangeStatus(leadId, targetStage);
  }

  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex min-w-max gap-4 p-4">
        {CRM_STAGES.map((stage) => {
          const stageLeads = leads.filter((l) => l.crm_status === stage.key);
          const isDropTarget = dragOverStage === stage.key;

          return (
            <div
              key={stage.key}
              onDragOver={(e) => handleDragOver(e, stage.key)}
              onDragLeave={() => setDragOverStage(null)}
              onDrop={(e) => handleDrop(e, stage.key)}
              className={`flex w-72 shrink-0 flex-col rounded-xl border transition ${
                isDropTarget
                  ? "border-emerald-500/70 bg-emerald-500/5"
                  : "border-zinc-800 bg-zinc-950/60"
              }`}
            >
              {/* Column header */}
              <div className="flex items-center justify-between border-b border-zinc-800/80 px-3.5 py-3">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${stage.dotClass}`} />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-200">
                    {stage.label}
                  </h3>
                </div>
                <span className="rounded-full bg-zinc-800 px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-300">
                  {stageLeads.length}
                </span>
              </div>

              {/* Cards */}
              <div className="flex min-h-[260px] flex-col gap-2.5 p-2.5">
                {stageLeads.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-zinc-800/80 p-4 text-center text-xs text-zinc-600">
                    Arrastrá un lead acá
                  </div>
                ) : (
                  stageLeads.map((lead) => {
                    const webMeta = WEBSITE_STATUS_META[lead.website_status];
                    return (
                      <div
                        key={lead.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, lead.id)}
                        onDragEnd={() => {
                          setDraggedLeadId(null);
                          setDragOverStage(null);
                        }}
                        onClick={() => onSelectLead(lead)}
                        className={`group cursor-pointer rounded-xl border border-zinc-800 bg-zinc-900/80 p-3 transition hover:border-zinc-600 ${
                          draggedLeadId === lead.id ? "opacity-40" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-white group-hover:text-emerald-300">
                              {lead.business_name}
                            </p>
                            <p className="truncate text-[11px] text-zinc-400">
                              {lead.niche} • {lead.city}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                                lead.lead_score >= 75
                                  ? "bg-emerald-500/20 text-emerald-400"
                                  : lead.lead_score >= 50
                                    ? "bg-amber-500/20 text-amber-300"
                                    : "bg-zinc-800 text-zinc-400"
                              }`}
                            >
                              {lead.lead_score}
                            </span>
                            <GripVertical className="h-3.5 w-3.5 text-zinc-600" />
                          </div>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${webMeta.badgeClass}`}
                          >
                            <Globe className="h-2.5 w-2.5" />
                            {webMeta.label}
                          </span>
                          {lead.google_rating && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] text-zinc-400">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              {lead.google_rating}
                            </span>
                          )}
                        </div>

                        <div className="mt-2.5 flex items-center justify-between border-t border-zinc-800/70 pt-2 text-[11px]">
                          <div className="flex items-center gap-2">
                            <span
                              className={
                                lead.has_whatsapp
                                  ? "text-emerald-400"
                                  : "text-zinc-600"
                              }
                              title={
                                lead.normalized_phone
                                  ? `+${lead.normalized_phone}`
                                  : "Sin WhatsApp"
                              }
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </span>
                            <span
                              className={
                                lead.email ? "text-violet-400" : "text-zinc-600"
                              }
                              title={lead.email || "Sin Email"}
                            >
                              <Mail className="h-3.5 w-3.5" />
                            </span>
                          </div>

                          <select
                            value={lead.crm_status}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              onChangeStatus(lead.id, e.target.value as CrmStatus)
                            }
                            aria-label="Cambiar etapa CRM"
                            className="rounded border border-zinc-700 bg-zinc-950 px-1.5 py-0.5 text-[10px] text-zinc-300 focus:border-emerald-500 focus:outline-none"
                          >
                            {CRM_STAGES.map((s) => (
                              <option key={s.key} value={s.key}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
