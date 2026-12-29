"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

export interface SelectOption {
  value: string;
  label: string;
  dotClass?: string;
}

interface Props {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  size?: "sm" | "md";
  className?: string;
  align?: "left" | "right";
  ariaLabel?: string;
}

export function CustomSelect({
  value,
  options,
  onChange,
  placeholder = "Seleccionar...",
  size = "sm",
  className = "",
  align = "left",
  ariaLabel,
}: Props) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const triggerPadding =
    size === "md" ? "px-3 py-2 text-sm" : "px-2.5 py-1.5 text-xs";

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-md border border-[#D6C3A8] bg-[#EFE4D2]/70 font-medium text-[#2A1E17] transition hover:border-[#2A1E17]/40 focus:border-[#2A1E17] focus:bg-[#FBF7F0] focus:outline-none ${triggerPadding}`}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {selected?.dotClass && (
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${selected.dotClass}`}
            />
          )}
          <span className="truncate">{selected?.label ?? placeholder}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#6B5649] transition-transform duration-150 ${
            open ? "rotate-180 text-[#2A1E17]" : ""
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.13, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`absolute z-50 mt-1 max-h-60 min-w-full overflow-y-auto rounded-lg border border-[#D6C3A8] bg-[#F7F0E4] p-1 shadow-lg shadow-[#2A1E17]/10 ${
              align === "right" ? "right-0" : "left-0"
            }`}
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition ${
                    isSelected
                      ? "bg-[#2A1E17] font-semibold text-[#EFE4D2]"
                      : "font-medium text-[#2A1E17] hover:bg-[#EFE4D2]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2 truncate">
                    {opt.dotClass && (
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${opt.dotClass}`}
                      />
                    )}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {isSelected && (
                    <Check className="h-3 w-3 shrink-0 text-[#FF5A4E]" />
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
