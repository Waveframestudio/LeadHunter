"use client";

import { useState } from "react";
import { X, Plus, Trash2, MessageCircle, Mail, Loader2 } from "lucide-react";
import type { Template } from "@/types/lead";

interface Props {
  isOpen: boolean;
  templates: Template[];
  onClose: () => void;
  onTemplatesChanged: () => Promise<void>;
}

const VARIABLE_CHIPS = [
  "{{nombre}}",
  "{{rubro}}",
  "{{ciudad}}",
  "{{diagnostico}}",
];

export function TemplatesModal({
  isOpen,
  templates,
  onClose,
  onTemplatesChanged,
}: Props) {
  const [name, setName] = useState("");
  const [channel, setChannel] = useState<"WHATSAPP" | "EMAIL">("WHATSAPP");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setIsCreating(true);
    try {
      const res = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          channel,
          subject: channel === "EMAIL" ? subject : null,
          body,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "No se pudo crear la plantilla.");
        return;
      }
      setName("");
      setSubject("");
      setBody("");
      await onTemplatesChanged();
    } catch {
      setErrorMsg("Error de red al guardar plantilla.");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/templates/${id}`, { method: "DELETE" });
      if (res.ok) {
        await onTemplatesChanged();
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1E17]/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#2A1E17]/20 bg-[#EFE4D2] shadow-2xl">
        {/* Header (30% Espresso Bark) */}
        <div className="flex items-center justify-between bg-[#2A1E17] px-6 py-4 text-[#EFE4D2]">
          <div>
            <h2 className="text-base font-bold">
              Plantillas de Outreach (WhatsApp y Email)
            </h2>
            <p className="text-xs text-[#EFE4D2]/75">
              Usá variables dinámicas para personalizar cada mensaje en 1 clic.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#EFE4D2]/75 hover:bg-[#3D2C22] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 gap-6 overflow-y-auto p-6 md:grid-cols-2">
          {/* Lista de plantillas */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#6B5649]">
              Plantillas Guardadas ({templates.length})
            </h3>
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-xl border border-[#D8C6AC] bg-[#F7F0E4] p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {tpl.channel === "WHATSAPP" ? (
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                    ) : (
                      <Mail className="h-3.5 w-3.5 text-[#FF5A4E]" />
                    )}
                    <span className="text-xs font-bold text-[#2A1E17]">
                      {tpl.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(tpl.id)}
                    disabled={deletingId === tpl.id}
                    className="rounded p-1 text-[#6B5649] hover:bg-[#FF5A4E]/15 hover:text-[#FF5A4E]"
                    title="Eliminar plantilla"
                  >
                    {deletingId === tpl.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
                {tpl.subject && (
                  <p className="mt-1 text-[11px] font-semibold text-[#2A1E17]">
                    Asunto: {tpl.subject}
                  </p>
                )}
                <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap text-xs text-[#6B5649]">
                  {tpl.body}
                </p>
              </div>
            ))}
          </div>

          {/* Formulario nueva plantilla */}
          <form
            onSubmit={handleCreate}
            className="flex flex-col space-y-3 rounded-xl border border-[#D8C6AC] bg-[#F7F0E4] p-4"
          >
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#2A1E17]">
              Crear Nueva Plantilla
            </h3>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#6B5649]">
                Nombre
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej: Seguimiento 48hs WhatsApp"
                className="w-full rounded-lg border border-[#D8C6AC] bg-[#EFE4D2]/60 px-3 py-1.5 text-xs text-[#2A1E17] placeholder-[#6B5649]/60 focus:border-[#FF5A4E] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#6B5649]">
                Canal
              </label>
              <select
                value={channel}
                onChange={(e) =>
                  setChannel(e.target.value as "WHATSAPP" | "EMAIL")
                }
                className="w-full rounded-lg border border-[#D8C6AC] bg-[#EFE4D2]/60 px-3 py-1.5 text-xs text-[#2A1E17] focus:border-[#FF5A4E] focus:outline-none"
              >
                <option value="WHATSAPP">WhatsApp</option>
                <option value="EMAIL">Email</option>
              </select>
            </div>

            {channel === "EMAIL" && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#6B5649]">
                  Asunto del Email
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Ej: Propuesta web para {{nombre}}"
                  className="w-full rounded-lg border border-[#D8C6AC] bg-[#EFE4D2]/60 px-3 py-1.5 text-xs text-[#2A1E17] placeholder-[#6B5649]/60 focus:border-[#FF5A4E] focus:outline-none"
                />
              </div>
            )}

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-[#6B5649]">
                  Mensaje
                </label>
                <div className="flex flex-wrap gap-1">
                  {VARIABLE_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() =>
                        setBody((prev) => `${prev}${prev ? " " : ""}${chip}`)
                      }
                      className="rounded bg-[#2A1E17] px-1.5 py-0.5 font-mono text-[10px] text-[#EFE4D2] hover:bg-[#FF5A4E]"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                required
                rows={6}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Hola {{nombre}}! Vi su negocio de {{rubro}} en {{ciudad}} y noté que {{diagnostico}}..."
                className="w-full rounded-lg border border-[#D8C6AC] bg-[#EFE4D2]/60 px-3 py-2 text-xs text-[#2A1E17] placeholder-[#6B5649]/60 focus:border-[#FF5A4E] focus:outline-none"
              />
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-[#FF5A4E]">{errorMsg}</p>
            )}

            <button
              type="submit"
              disabled={isCreating}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#FF5A4E] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#E6493D] disabled:opacity-50"
            >
              {isCreating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Guardar Plantilla
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
