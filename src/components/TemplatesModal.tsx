"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Plus,
  Trash2,
  MessageCircle,
  Mail,
  Loader2,
  Save,
  Star,
  Check,
} from "lucide-react";
import type { Template } from "@/types/lead";
import { CustomSelect } from "./CustomSelect";

interface Props {
  isOpen: boolean;
  templates: Template[];
  onClose: () => void;
  onTemplatesChanged: () => Promise<void>;
}

const VARIABLES = [
  { token: "{{nombre}}", label: "Nombre" },
  { token: "{{rubro}}", label: "Rubro" },
  { token: "{{ciudad}}", label: "Ciudad" },
  { token: "{{diagnostico}}", label: "Diagnóstico" },
];

function previewSample(text: string): string {
  const sample: Record<string, string> = {
    nombre: "Clínica Dental Belgrano",
    rubro: "odontología",
    ciudad: "Córdoba",
    diagnostico: "todavía no cuentan con una página web propia",
    web: "sin sitio web",
  };
  return text.replace(
    /\{\{\s*(nombre|rubro|ciudad|diagnostico|web)\s*\}\}/gi,
    (_, key: string) => sample[key.toLowerCase()] ?? ""
  );
}

export function TemplatesModal({
  isOpen,
  templates,
  onClose,
  onTemplatesChanged,
}: Props) {
  const [channelFilter, setChannelFilter] = useState<"ALL" | "WHATSAPP" | "EMAIL">(
    "ALL"
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [channel, setChannel] = useState<"WHATSAPP" | "EMAIL">("WHATSAPP");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [isDefault, setIsDefault] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const filteredTemplates = useMemo(() => {
    if (channelFilter === "ALL") return templates;
    return templates.filter((t) => t.channel === channelFilter);
  }, [templates, channelFilter]);

  // Bloquear scroll del body y cerrar con Escape
  useEffect(() => {
    if (!isOpen) return;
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
  }, [isOpen, onClose]);

  // Seleccionar la primera plantilla al abrir el modal
  useEffect(() => {
    if (!isOpen) return;
    if (templates.length > 0 && editingId === null && !name && !body) {
      selectTemplate(templates[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, templates]);

  // Auto-grow del textarea al escribir o cambiar de plantilla
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(120, el.scrollHeight)}px`;
  }, [body, isOpen, editingId]);

  function selectTemplate(tpl: Template) {
    setEditingId(tpl.id);
    setName(tpl.name);
    setChannel(tpl.channel);
    setSubject(tpl.subject ?? "");
    setBody(tpl.body);
    setIsDefault(tpl.is_default);
    setConfirmDelete(false);
    setErrorMsg(null);
    setSavedNotice(false);
  }

  function startNewTemplate() {
    setEditingId(null);
    setName("");
    setChannel(channelFilter === "EMAIL" ? "EMAIL" : "WHATSAPP");
    setSubject("");
    setBody("");
    setIsDefault(false);
    setConfirmDelete(false);
    setErrorMsg(null);
    setSavedNotice(false);
  }

  function insertVariable(token: string) {
    const el = textareaRef.current;
    if (!el) {
      setBody((prev) => `${prev}${prev ? " " : ""}${token}`);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = body.slice(0, start) + token + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + token.length;
      el.setSelectionRange(pos, pos);
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSavedNotice(false);
    setIsSaving(true);

    try {
      const endpoint = editingId
        ? `/api/templates/${editingId}`
        : "/api/templates";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          channel,
          subject: channel === "EMAIL" ? subject : null,
          body,
          is_default: isDefault,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "No se pudo guardar la plantilla.");
        return;
      }

      await onTemplatesChanged();
      if (!editingId && data.template) {
        setEditingId(data.template.id);
      }
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } catch {
      setErrorMsg("Error de red al guardar plantilla.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingId) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/templates/${editingId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await onTemplatesChanged();
        const remaining = templates.filter((t) => t.id !== editingId);
        if (remaining.length > 0) {
          selectTemplate(remaining[0]);
        } else {
          startNewTemplate();
        }
      }
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="templates-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1E17]/60 p-4 backdrop-blur-xs"
        >
          <motion.div
            key="templates-dialog"
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex h-[84vh] max-h-[760px] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#2A1E17]/20 bg-[#F7F0E4] shadow-2xl"
          >
        {/* Header limpio */}
        <div className="flex items-center justify-between bg-[#2A1E17] px-5 py-3.5 text-[#EFE4D2]">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-bold tracking-tight text-white">
              Plantillas de Mensajes
            </h2>
            <span className="font-mono text-[11px] text-[#EFE4D2]/55">
              {templates.length} guardadas
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-md p-1 text-[#EFE4D2]/70 transition hover:bg-[#3D2C22] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Split Master-Detail */}
        <div className="grid min-h-0 flex-1 md:grid-cols-12">
          {/* Columna izquierda: Biblioteca de plantillas */}
          <aside className="flex min-h-0 flex-col border-b border-[#D6C3A8] bg-[#EFE4D2]/70 md:col-span-4 md:border-b-0 md:border-r">
            <div className="flex items-center justify-between gap-2 border-b border-[#D6C3A8] p-3">
              <div className="inline-flex rounded-md border border-[#D6C3A8] bg-[#F7F0E4] p-0.5 text-[11px] font-semibold">
                {(["ALL", "WHATSAPP", "EMAIL"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setChannelFilter(tab)}
                    className={`rounded px-2 py-1 transition ${
                      channelFilter === tab
                        ? "bg-[#2A1E17] text-[#EFE4D2]"
                        : "text-[#6B5649] hover:text-[#2A1E17]"
                    }`}
                  >
                    {tab === "ALL"
                      ? "Todas"
                      : tab === "WHATSAPP"
                        ? "WhatsApp"
                        : "Email"}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={startNewTemplate}
                className="inline-flex items-center gap-1 rounded-md bg-[#FF5A4E] px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-[#E6493D]"
              >
                <Plus className="h-3.5 w-3.5" />
                Nueva
              </button>
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
              {filteredTemplates.length === 0 ? (
                <p className="px-3 py-8 text-center text-xs text-[#6B5649]">
                  No hay plantillas en este canal.
                </p>
              ) : (
                filteredTemplates.map((tpl) => {
                  const isActive = editingId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => selectTemplate(tpl)}
                      className={`w-full rounded-lg border px-3 py-2.5 text-left transition ${
                        isActive
                          ? "border-[#2A1E17] bg-[#2A1E17] text-[#EFE4D2]"
                          : "border-transparent bg-[#F7F0E4]/80 text-[#2A1E17] hover:border-[#D6C3A8] hover:bg-[#F7F0E4]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          {tpl.channel === "WHATSAPP" ? (
                            <MessageCircle
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isActive ? "text-emerald-400" : "text-emerald-700"
                              }`}
                            />
                          ) : (
                            <Mail
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isActive ? "text-[#FF5A4E]" : "text-[#FF5A4E]"
                              }`}
                            />
                          )}
                          <span className="truncate text-xs font-semibold">
                            {tpl.name}
                          </span>
                        </div>
                        {tpl.is_default && (
                          <Star
                            className={`h-3 w-3 shrink-0 ${
                              isActive
                                ? "fill-[#FF5A4E] text-[#FF5A4E]"
                                : "fill-amber-500 text-amber-500"
                            }`}
                          />
                        )}
                      </div>
                      <p
                        className={`mt-1 line-clamp-2 text-[11px] leading-relaxed ${
                          isActive ? "text-[#EFE4D2]/70" : "text-[#6B5649]"
                        }`}
                      >
                        {tpl.body}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Columna derecha: Editor + Vista previa */}
          <form
            onSubmit={handleSubmit}
            className="flex min-h-0 flex-col overflow-y-auto p-5 md:col-span-8"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#6B5649]">
                {editingId ? "Editando plantilla" : "Nueva plantilla"}
              </h3>

              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#6B5649]">
                <input
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="accent-[#FF5A4E]"
                />
                Predeterminada del canal
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-[#2A1E17]">
                  Título interno
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej: Primer mensaje — Sin web"
                  className="w-full rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-3 py-2 text-sm text-[#2A1E17] placeholder-[#6B5649]/60 focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A1E17]">
                  Canal
                </label>
                <CustomSelect
                  value={channel}
                  size="md"
                  onChange={(val) => setChannel(val as "WHATSAPP" | "EMAIL")}
                  options={[
                    { value: "WHATSAPP", label: "WhatsApp" },
                    { value: "EMAIL", label: "Email" },
                  ]}
                  ariaLabel="Canal de plantilla"
                />
              </div>
            </div>

            {channel === "EMAIL" && (
              <div className="mt-3">
                <label className="mb-1 block text-xs font-semibold text-[#2A1E17]">
                  Asunto del correo
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Ej: Consulta rápida sobre {{nombre}}"
                  className="w-full rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-3 py-2 text-sm text-[#2A1E17] placeholder-[#6B5649]/60 focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none"
                />
              </div>
            )}

            {/* Editor con variables bien espaciadas y textarea auto-expandible */}
            <div className="mt-4">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[#2A1E17]">
                  Mensaje
                </label>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 text-[10px] font-medium text-[#6B5649]">
                    Insertar:
                  </span>
                  {VARIABLES.map((v) => (
                    <button
                      key={v.token}
                      type="button"
                      onClick={() => insertVariable(v.token)}
                      className="rounded border border-[#D6C3A8] bg-[#EFE4D2] px-2 py-0.5 font-mono text-[10px] font-medium text-[#2A1E17] transition hover:border-[#2A1E17] hover:bg-[#2A1E17] hover:text-[#EFE4D2]"
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                ref={textareaRef}
                required
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Escribí un mensaje natural y directo. Se agranda automáticamente a medida que escribís..."
                className="w-full resize-none overflow-hidden rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/60 px-3.5 py-2.5 text-sm leading-relaxed text-[#2A1E17] placeholder-[#6B5649]/60 focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none"
              />
            </div>

            {/* Vista previa en vivo */}
            {body.trim() && (
              <div className="mt-4 rounded-lg border border-[#D6C3A8] bg-[#EFE4D2]/55 p-3.5">
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#6B5649]">
                  Vista previa con negocio de ejemplo
                </p>
                {channel === "EMAIL" && subject.trim() && (
                  <p className="mb-1.5 text-xs font-semibold text-[#2A1E17]">
                    Asunto: {previewSample(subject)}
                  </p>
                )}
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#2A1E17]/90">
                  {previewSample(body)}
                </p>
              </div>
            )}

            {errorMsg && (
              <p className="mt-3 text-xs font-medium text-[#FF5A4E]">
                {errorMsg}
              </p>
            )}

            {/* Barra de acciones */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#D6C3A8] pt-4">
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#FF5A4E] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#E6493D] disabled:opacity-50"
                >
                  {isSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  {editingId ? "Guardar cambios" : "Crear plantilla"}
                </button>

                {savedNotice && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800">
                    <Check className="h-3.5 w-3.5" />
                    Guardado
                  </span>
                )}
              </div>

              {editingId &&
                (!confirmDelete ? (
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
                      disabled={isDeleting}
                      onClick={handleDelete}
                      className="rounded-md bg-[#FF5A4E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#E6493D]"
                    >
                      {isDeleting ? "Eliminando..." : "¿Confirmar borrado?"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2 py-1.5 text-xs text-[#6B5649] hover:text-[#2A1E17]"
                    >
                      Cancelar
                    </button>
                  </div>
                ))}
            </div>
          </form>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
