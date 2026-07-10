"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { GroceryItem, GrocerySection } from "@/lib/grocery";

const AISLE_EMOJI: Record<string, string> = {
  verduleria: "🥬",
  carniceria: "🥩",
  pescaderia: "🐟",
  fiambreria: "🧀",
  lacteos: "🥛",
  panaderia: "🍞",
  almacen: "🥫",
  congelados: "🧊",
  bebidas: "🥤",
  otros: "🧺",
};

const STORAGE_PREFIX = "nutriai:groceries:v2:";
const unitLabel = (unit: string) => (unit === "unit" ? "u" : unit);

export function GroceryList({
  planId,
  sections,
  staples,
}: {
  planId: string;
  sections: GrocerySection[];
  staples: GroceryItem[];
}) {
  const t = useTranslations("groceries");
  const tAisle = useTranslations("aisles");
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [pantryOpen, setPantryOpen] = useState(false);

  // Checks are scoped per plan: a new week (or another account on this
  // browser) starts clean instead of inheriting someone else's ticks.
  const storageKey = STORAGE_PREFIX + planId;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      setChecked(raw ? new Set<number>(JSON.parse(raw)) : new Set());
      // Prune entries from other (older) plans + the old global v1 key.
      localStorage.removeItem("nutriai:groceries:v1");
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key?.startsWith(STORAGE_PREFIX) && key !== storageKey) {
          localStorage.removeItem(key);
        }
      }
    } catch {
      /* ignore corrupt storage */
    }
  }, [storageKey]);

  function toggle(id: number) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(storageKey, JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  const allItems = sections.flatMap((s) => s.items);
  const total = allItems.length;
  const done = allItems.filter((i) => checked.has(i.ingredientId)).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const complete = total > 0 && done === total;

  return (
    <div className="flex flex-col gap-4">
      {/* Progress */}
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="mb-2 flex items-center justify-between text-sm font-medium">
          <span className={cn(complete && "text-primary")}>
            {complete ? t("allDone") : t("progress", { checked: done, total })}
          </span>
          <span className="tabular-nums text-muted-foreground">{pct}%</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Aisle sections */}
      {sections.map((section, index) => (
        <section
          key={section.aisle}
          className="animate-in fade-in slide-in-from-bottom-2 overflow-hidden rounded-2xl border border-border bg-card"
          style={{ animationDelay: `${index * 60}ms`, animationFillMode: "both" }}
        >
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <span className="text-lg" aria-hidden>
              {AISLE_EMOJI[section.aisle] ?? "🧺"}
            </span>
            <h2 className="text-sm font-semibold">{tAisle(section.aisle)}</h2>
            <span className="ml-auto text-xs text-muted-foreground">
              {section.items.length}
            </span>
          </div>
          <ul className="divide-y divide-border">
            {section.items.map((item) => {
              const isChecked = checked.has(item.ingredientId);
              return (
                <li key={item.ingredientId}>
                  <button
                    type="button"
                    onClick={() => toggle(item.ingredientId)}
                    aria-pressed={isChecked}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition-transform active:scale-[0.99]"
                  >
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-200",
                        isChecked
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border",
                      )}
                    >
                      <Check
                        className={cn(
                          "size-3.5 transition-transform duration-200",
                          isChecked ? "scale-100" : "scale-0",
                        )}
                        aria-hidden
                      />
                    </span>
                    <span
                      className={cn(
                        "flex-1 text-sm transition-colors",
                        isChecked && "text-muted-foreground line-through",
                      )}
                    >
                      {item.name}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 text-sm font-medium tabular-nums",
                        isChecked ? "text-muted-foreground" : "text-foreground",
                      )}
                    >
                      {item.qty} {unitLabel(item.unit)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {/* Pantry staples — collapsed by default */}
      {staples.length > 0 ? (
        <div className="overflow-hidden rounded-2xl border border-dashed border-border bg-card">
          <button
            type="button"
            onClick={() => setPantryOpen((open) => !open)}
            aria-expanded={pantryOpen}
            className="flex w-full items-center gap-2 px-4 py-3 text-sm font-medium"
          >
            <span aria-hidden>🧂</span>
            {t("pantryTitle")}
            <span className="text-muted-foreground">({staples.length})</span>
            <ChevronDown
              className={cn(
                "ml-auto size-4 text-muted-foreground transition-transform duration-200",
                pantryOpen && "rotate-180",
              )}
              aria-hidden
            />
          </button>
          {pantryOpen ? (
            <ul className="animate-in fade-in slide-in-from-top-1 divide-y divide-border border-t border-border">
              {staples.map((item) => (
                <li
                  key={item.ingredientId}
                  className="flex items-center gap-3 px-4 py-3 text-sm text-muted-foreground"
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted">
                    <Check className="size-3.5" aria-hidden />
                  </span>
                  <span className="flex-1">{item.name}</span>
                  <span className="tabular-nums">
                    {item.qty} {unitLabel(item.unit)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
