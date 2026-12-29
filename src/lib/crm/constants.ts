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
    dotClass: "bg-zinc-400",
    badgeClass: "bg-zinc-800 text-zinc-300 border-zinc-700",
  },
  {
    key: "QUALIFIED",
    label: "Calificado",
    dotClass: "bg-emerald-400",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  {
    key: "CONTACTED",
    label: "Contactado",
    dotClass: "bg-sky-400",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
  {
    key: "REPLIED",
    label: "Respondió",
    dotClass: "bg-violet-400",
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  },
  {
    key: "PROPOSAL",
    label: "Propuesta",
    dotClass: "bg-amber-400",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  {
    key: "WON",
    label: "Ganado",
    dotClass: "bg-green-400",
    badgeClass: "bg-green-500/20 text-green-300 border-green-500/40",
  },
  {
    key: "DISCARDED",
    label: "Descartado",
    dotClass: "bg-red-400",
    badgeClass: "bg-red-500/10 text-red-300 border-red-500/30",
  },
];

export const CRM_STAGE_MAP = Object.fromEntries(
  CRM_STAGES.map((s) => [s.key, s])
) as Record<CrmStatus, (typeof CRM_STAGES)[number]>;

export const WEBSITE_STATUS_META: Record<
  WebsiteStatus,
  { label: string; badgeClass: string }
> = {
  NO_WEBSITE: {
    label: "Sin Web",
    badgeClass: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  },
  SOCIAL_ONLY: {
    label: "Solo Redes",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  BROKEN_OR_OUTDATED: {
    label: "Web Deficiente",
    badgeClass: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  },
  PENDING: {
    label: "Por Auditar",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
  VALID_WEBSITE: {
    label: "Web OK",
    badgeClass: "bg-zinc-700/40 text-zinc-400 border-zinc-700",
  },
};
