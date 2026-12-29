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
              className={`flex w-72 shrink-0 flex-col overflow-hidden rounded-xl border transition ${
                isDropTarget
                  ? "border-[#FF5A4E] bg-[#FF5A4E]/10"
                  : "border-[#D8C6AC] bg-[#EFE4D2]/70"
              }`}
            >
              {/* Column header (30% Espresso Bark) */}
              <div className="flex items-center justify-between bg-[#2A1E17] px-3.5 py-3 text-[#EFE4D2]">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${stage.dotClass}`} />
                  <h3 className="text-xs font-semibold uppercase tracking-wide">
                    {stage.label}
                  </h3>
                </div>
                <span className="rounded-full bg-[#3D2C22] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#EFE4D2]">
                  {stageLeads.length}
                </span>
              </div>

              {/* Cards */}
              <div className="flex min-h-[260px] flex-col gap-2.5 p-2.5">
                {stageLeads.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-[#D8C6AC] p-4 text-center text-xs text-[#6B5649]">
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
                        className={`group cursor-pointer rounded-xl border border-[#D8C6AC] bg-[#F7F0E4] p-3 shadow-xs transition hover:border-[#2A1E17]/40 ${
                          draggedLeadId === lead.id ? "opacity-40" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#2A1E17] group-hover:text-[#FF5A4E]">
                              {lead.business_name}
                            </p>
                            <p className="truncate text-[11px] text-[#6B5649]">
                              {lead.niche} • {lead.city}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                                lead.lead_score >= 75
                                  ? "bg-[#FF5A4E] text-white"
                                  : lead.lead_score >= 50
                                    ? "bg-[#2A1E17] text-[#EFE4D2]"
                                    : "bg-[#E4D4BC] text-[#2A1E17]"
                              }`}
                            >
                              {lead.lead_score}
                            </span>
                            <GripVertical className="h-3.5 w-3.5 text-[#6B5649]/60" />
                          </div>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${webMeta.badgeClass}`}
                          >
                            <Globe className="h-2.5 w-2.5" />
                            {webMeta.label}
                          </span>
                          {lead.google_rating && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#6B5649]">
                              <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                              {lead.google_rating}
                            </span>
                          )}
                        </div>

                        <div className="mt-2.5 flex items-center justify-between border-t border-[#D8C6AC]/70 pt-2 text-[11px]">
                          <div className="flex items-center gap-2">
                            <span
                              className={
                                lead.has_whatsapp
                                  ? "text-emerald-700"
                                  : "text-[#B8A48E]"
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
                                lead.email ? "text-[#2A1E17]" : "text-[#B8A48E]"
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
                            className="rounded border border-[#D8C6AC] bg-[#EFE4D2] px-1.5 py-0.5 text-[10px] font-medium text-[#2A1E17] focus:border-[#FF5A4E] focus:outline-none"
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
