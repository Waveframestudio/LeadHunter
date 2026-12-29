import type { CrmStatus, WebsiteStatus } from "@/types/lead";

export const CRM_STAGES: Array<{
  key: CrmStatus;
  label: string;
  dotClass: string;
  badgeClass: string;
}> = [
  {
    key: "NEW",
    label: "Nuevo",
    dotClass: "bg-[#B8A48E]",
    badgeClass: "bg-[#EFE4D2] text-[#2A1E17] border-[#D8C6AC]",
  },
  {
    key: "QUALIFIED",
    label: "Calificado",
    dotClass: "bg-[#FF5A4E]",
    badgeClass: "bg-[#FF5A4E]/15 text-[#B53027] border-[#FF5A4E]/35",
  },
  {
    key: "CONTACTED",
    label: "Contactado",
    dotClass: "bg-sky-500",
    badgeClass: "bg-sky-500/15 text-sky-900 border-sky-600/30",
  },
  {
    key: "REPLIED",
    label: "Respondió",
    dotClass: "bg-amber-500",
    badgeClass: "bg-amber-500/20 text-amber-950 border-amber-600/30",
  },
  {
    key: "PROPOSAL",
    label: "Propuesta",
    dotClass: "bg-purple-500",
    badgeClass: "bg-purple-500/15 text-purple-950 border-purple-600/30",
  },
  {
    key: "WON",
    label: "Ganado",
    dotClass: "bg-emerald-600",
    badgeClass: "bg-emerald-600/15 text-emerald-950 border-emerald-700/30",
  },
  {
    key: "DISCARDED",
    label: "Descartado",
    dotClass: "bg-stone-500",
    badgeClass: "bg-stone-500/15 text-stone-700 border-stone-500/30",
  },
];

export const CRM_STAGE_MAP = Object.fromEntries(
  CRM_STAGES.map((s) => [s.key, s])
) as Record<CrmStatus, (typeof CRM_STAGES)[number]>;

export const WEBSITE_STATUS_META: Record<
  WebsiteStatus,
  { label: string; dotClass: string; textClass: string; badgeClass: string }
> = {
  NO_WEBSITE: {
    label: "Sin web",
    dotClass: "bg-[#FF5A4E]",
    textClass: "text-[#2A1E17]",
    badgeClass: "bg-[#FF5A4E]/15 text-[#B53027] border-[#FF5A4E]/35",
  },
  SOCIAL_ONLY: {
    label: "Solo redes",
    dotClass: "bg-amber-600",
    textClass: "text-[#2A1E17]",
    badgeClass: "bg-amber-500/20 text-amber-950 border-amber-600/35",
  },
  BROKEN_OR_OUTDATED: {
    label: "Web deficiente",
    dotClass: "bg-orange-600",
    textClass: "text-[#2A1E17]",
    badgeClass: "bg-orange-500/20 text-orange-950 border-orange-600/35",
  },
  PENDING: {
    label: "Por analizar",
    dotClass: "bg-[#6B5649]",
    textClass: "text-[#6B5649]",
    badgeClass: "bg-[#2A1E17]/10 text-[#2A1E17] border-[#2A1E17]/20",
  },
  VALID_WEBSITE: {
    label: "Web activa",
    dotClass: "bg-emerald-600",
    textClass: "text-[#6B5649]",
    badgeClass: "bg-emerald-600/15 text-emerald-950 border-emerald-700/30",
  },
};
