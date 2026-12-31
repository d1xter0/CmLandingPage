"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { normalizeLookupText } from "@/lib/delivery/orderMapper";
import type { DeliveryCommune } from "@/lib/delivery/types";
import { cn } from "@/lib/utils";

interface SearchableCommuneSelectProps {
  id: string;
  communes: DeliveryCommune[];
  value: string;
  onChange: (commune: string) => void;
  disabled?: boolean;
  error?: boolean;
  wilayaName?: string;
}

export function SearchableCommuneSelect({
  id,
  communes,
  value,
  onChange,
  disabled = false,
  error = false,
  wilayaName,
}: SearchableCommuneSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const filtered = useMemo(() => {
    const needle = normalizeLookupText(query);
    if (!needle) return communes;
    return communes.filter((c) =>
      normalizeLookupText(c.commune).includes(needle)
    );
  }, [communes, query]);

  // Close dropdown on click outside
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  // Reset open state when route is hidden by Next.js 16 <Activity>
  useLayoutEffect(() => {
    return () => {
      setOpen(false);
      setQuery("");
    };
  }, []);

  // Focus search input when opening
  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  // Keep active item visible inside scrollable listbox
  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.children[activeIndex] as
      | HTMLElement
      | undefined;
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const selectCommune = (name: string) => {
    onChange(name);
    setOpen(false);
    setQuery("");
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      setQuery("");
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length === 0 ? 0 : Math.min(filtered.length - 1, prev + 1)
      );
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(0, prev - 1));
      return;
    }
    if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      selectCommune(filtered[activeIndex].commune);
    }
  };

  const listboxId = `${id}-listbox`;
  const placeholderText = wilayaName
    ? `Rechercher une commune (${wilayaName})`
    : "Sélectionnez votre commune";

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <button
          id={id}
          type="button"
          role="combobox"
          disabled={disabled}
          aria-controls={listboxId}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-invalid={error}
          onClick={() => {
            if (disabled) return;
            setActiveIndex(0);
            setOpen((prev) => !prev);
          }}
          className={cn(
            "flex h-12 w-full items-center justify-between gap-2 rounded-md border bg-background pl-3.5 text-left text-base transition-colors focus:outline-none focus:ring-1 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer",
            value && !disabled ? "pr-16" : "pr-10",
            error
              ? "border-red-600 focus:border-red-600 focus:ring-red-600"
              : open
                ? "border-foreground ring-1 ring-foreground"
                : "border-border hover:border-foreground/40 focus:border-foreground focus:ring-foreground"
          )}
        >
          <span
            className={cn(
              "truncate",
              value ? "text-foreground" : "text-muted/70"
            )}
          >
            {value || placeholderText}
          </span>
        </button>

        {value && !disabled && (
          <button
            type="button"
            aria-label="Effacer la commune"
            onClick={() => {
              onChange("");
              setQuery("");
            }}
            className="absolute right-9 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-foreground cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}

        <ChevronDown
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted transition-transform",
            open && "rotate-180"
          )}
        />
      </div>

      {open && !disabled && (
        <div className="absolute left-0 right-0 z-30 mt-1.5 overflow-hidden rounded-md border border-border bg-background shadow-lg">
          <div className="flex items-center gap-2 border-b border-border bg-surface/40 px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Tapez pour filtrer les communes…"
              aria-label="Filtrer les communes"
              className="w-full bg-transparent text-base text-foreground placeholder:text-muted/60 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setActiveIndex(0);
                  inputRef.current?.focus();
                }}
                aria-label="Effacer la recherche"
                className="text-muted hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <ul
            id={listboxId}
            ref={listRef}
            role="listbox"
            aria-label="Communes livrables"
            className="max-h-60 overflow-y-auto py-1"
          >
            {filtered.length === 0 ? (
              <li className="px-3.5 py-3 text-sm text-muted">
                Aucune commune livrable trouvée.
              </li>
            ) : (
              filtered.map((item, idx) => {
                const isSelected = item.commune === value;
                const isHighlighted = idx === activeIndex;
                return (
                  <li
                    key={item.id}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => selectCommune(item.commune)}
                    className={cn(
                      "flex cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-sm transition-colors",
                      isSelected
                        ? "bg-surface font-medium text-foreground"
                        : isHighlighted
                          ? "bg-surface/65 text-foreground"
                          : "text-foreground/90 hover:bg-surface/50"
                    )}
                  >
                    <span className="truncate">{item.commune}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-[11px] tabular-nums text-muted">
                        {item.code_postal}
                      </span>
                      {isSelected && (
                        <Check
                          className="h-3.5 w-3.5 text-accent"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
