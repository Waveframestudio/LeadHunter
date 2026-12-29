"use client";

import { useState } from "react";
import { Mail, MessageCircle, Star, GripVertical } from "lucide-react";
import type { CrmStatus, Lead } from "@/types/lead";
import { CRM_STAGES, WEBSITE_STATUS_META } from "@/lib/crm/constants";
import { CustomSelect } from "./CustomSelect";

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
    <div className="p-3.5">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-7">
        {CRM_STAGES.map((stage) => {
          const stageLeads = leads.filter((l) => l.crm_status === stage.key);
          const isDropTarget = dragOverStage === stage.key;

          return (
            <div
              key={stage.key}
              onDragOver={(e) => handleDragOver(e, stage.key)}
              onDragLeave={() => setDragOverStage(null)}
              onDrop={(e) => handleDrop(e, stage.key)}
              className={`flex min-w-0 flex-col overflow-hidden rounded-lg border transition ${
                isDropTarget
                  ? "border-[#FF5A4E] bg-[#FF5A4E]/10"
                  : "border-[#D6C3A8] bg-[#EFE4D2]/75"
              }`}
            >
              {/* Column header (30% Espresso Bark) */}
              <div className="flex items-center justify-between gap-1 bg-[#2A1E17] px-2.5 py-2.5 text-[#EFE4D2]">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${stage.dotClass}`}
                  />
                  <h3 className="truncate text-[11px] font-semibold uppercase tracking-wide">
                    {stage.label}
                  </h3>
                </div>
                <span className="shrink-0 rounded bg-[#3D2C22] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#EFE4D2]">
                  {stageLeads.length}
                </span>
              </div>

              {/* Cards */}
              <div className="flex min-h-[300px] flex-1 flex-col gap-2 p-2">
                {stageLeads.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-md border border-dashed border-[#D6C3A8] p-3 text-center text-[11px] text-[#6B5649]/80">
                    Soltá acá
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
                        className={`group cursor-pointer rounded-md border border-[#D6C3A8] bg-[#F7F0E4] p-2.5 shadow-2xs transition hover:border-[#2A1E17]/45 ${
                          draggedLeadId === lead.id ? "opacity-40" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#2A1E17] group-hover:text-[#FF5A4E]">
                              {lead.business_name}
                            </p>
                            <p className="truncate text-[10px] text-[#6B5649]">
                              {lead.niche} · {lead.city}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-0.5">
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                                lead.lead_score >= 75
                                  ? "bg-[#FF5A4E] text-white"
                                  : lead.lead_score >= 50
                                    ? "bg-[#2A1E17] text-[#EFE4D2]"
                                    : "bg-[#E4D4BC] text-[#2A1E17]"
                              }`}
                            >
                              {lead.lead_score}
                            </span>
                            <GripVertical className="h-3 w-3 text-[#6B5649]/50" />
                          </div>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px]">
                          <span
                            className={`inline-flex items-center gap-1.5 font-semibold ${webMeta.textClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${webMeta.dotClass}`}
                            />
                            {webMeta.label}
                          </span>
                          {lead.google_rating && (
                            <span className="inline-flex items-center gap-0.5 font-mono font-medium text-[#6B5649]">
                              <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                              {lead.google_rating}
                            </span>
                          )}
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-1 border-t border-[#D6C3A8]/70 pt-1.5 text-[10px]">
                          <div className="flex items-center gap-1.5">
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
                              <MessageCircle className="h-3 w-3" />
                            </span>
                            <span
                              className={
                                lead.email ? "text-[#2A1E17]" : "text-[#B8A48E]"
                              }
                              title={lead.email || "Sin Email"}
                            >
                              <Mail className="h-3 w-3" />
                            </span>
                          </div>

                          <CustomSelect
                            value={lead.crm_status}
                            onChange={(val) =>
                              onChangeStatus(lead.id, val as CrmStatus)
                            }
                            options={CRM_STAGES.map((s) => ({
                              value: s.key,
                              label: s.label,
                              dotClass: s.dotClass,
                            }))}
                            align="right"
                            ariaLabel="Cambiar etapa CRM"
                            className="w-[104px]"
                          />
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
