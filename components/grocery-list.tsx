"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronDown, Plus, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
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

type ManualItem = { id: string; name: string; checked: boolean };

type Persisted = {
  checked: number[];
  hidden: number[];
  manual: ManualItem[];
};

const EMPTY: Persisted = { checked: [], hidden: [], manual: [] };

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
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const [manual, setManual] = useState<ManualItem[]>([]);
  const [newItem, setNewItem] = useState("");
  const [pantryOpen, setPantryOpen] = useState(false);

  // All list state is scoped per plan: a new week (or another account on
  // this browser) starts clean. DB sync via grocery_items is Phase 6.
  const storageKey = STORAGE_PREFIX + planId;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const data: Persisted = raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
      setChecked(new Set(data.checked));
      setHidden(new Set(data.hidden));
      setManual(data.manual);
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

  function persist(next: {
    checked?: Set<number>;
    hidden?: Set<number>;
    manual?: ManualItem[];
  }) {
    try {
      const data: Persisted = {
        checked: [...(next.checked ?? checked)],
        hidden: [...(next.hidden ?? hidden)],
        manual: next.manual ?? manual,
      };
      localStorage.setItem(storageKey, JSON.stringify(data));
    } catch {
      /* ignore */
    }
  }

  function toggle(id: number) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      persist({ checked: next });
      return next;
    });
  }

  function hide(id: number) {
    setHidden((prev) => {
      const next = new Set(prev).add(id);
      persist({ hidden: next });
      return next;
    });
  }

  function addManual() {
    const name = newItem.trim();
    if (!name) return;
    const next = [
      ...manual,
      { id: `m${Date.now()}`, name, checked: false },
    ];
    setManual(next);
    setNewItem("");
    persist({ manual: next });
  }

  function toggleManual(id: string) {
    const next = manual.map((m) =>
      m.id === id ? { ...m, checked: !m.checked } : m,
    );
    setManual(next);
    persist({ manual: next });
  }

  function removeManual(id: string) {
    const next = manual.filter((m) => m.id !== id);
    setManual(next);
    persist({ manual: next });
  }

  const visibleSections = useMemo(
    () =>
      sections
        .map((s) => ({
          ...s,
          items: s.items.filter((i) => !hidden.has(i.ingredientId)),
        }))
        .filter((s) => s.items.length > 0),
    [sections, hidden],
  );

  const catalogItems = visibleSections.flatMap((s) => s.items);
  const total = catalogItems.length + manual.length;
  const done =
    catalogItems.filter((i) => checked.has(i.ingredientId)).length +
    manual.filter((m) => m.checked).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const complete = total > 0 && done === total;

  async function shareList() {
    const lines: string[] = [`🛒 ${t("title")}`];
    for (const section of visibleSections) {
      lines.push("", `${AISLE_EMOJI[section.aisle] ?? "🧺"} ${tAisle(section.aisle)}`);
      for (const item of section.items) {
        const mark = checked.has(item.ingredientId) ? "✅" : "◻️";
        lines.push(`${mark} ${item.name} — ${item.qty} ${unitLabel(item.unit)}`);
      }
    }
    if (manual.length) {
      lines.push("", `➕ ${t("manualTitle")}`);
      for (const m of manual) lines.push(`${m.checked ? "✅" : "◻️"} ${m.name}`);
    }
    const text = lines.join("\n");
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      toast.success(t("copied"));
    } catch (err) {
      // AbortError = user closed the share sheet; anything else → real error.
      if ((err as Error)?.name !== "AbortError") toast.error(t("shareError"));
    }
  }

  const itemRow = (
    key: string | number,
    isChecked: boolean,
    onToggle: () => void,
    onRemove: () => void,
    name: string,
    qtyLabel?: string,
  ) => (
    <li key={key} className="flex items-center">
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={isChecked}
        className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition-transform active:scale-[0.99]"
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
            "min-w-0 flex-1 truncate text-sm transition-colors",
            isChecked && "text-muted-foreground line-through",
          )}
        >
          {name}
        </span>
        {qtyLabel ? (
          <span
            className={cn(
              "shrink-0 text-sm font-medium tabular-nums",
              isChecked ? "text-muted-foreground" : "text-foreground",
            )}
          >
            {qtyLabel}
          </span>
        ) : null}
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={t("removeItem", { name })}
        className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground/60 transition-colors hover:bg-danger/10 hover:text-danger"
      >
        <X className="size-4" aria-hidden />
      </button>
    </li>
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Progress + share */}
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="mb-2 flex items-center justify-between gap-2 text-sm font-medium">
          <span className={cn(complete && "text-primary")}>
            {complete ? t("allDone") : t("progress", { checked: done, total })}
          </span>
          <div className="flex items-center gap-2">
            <span className="tabular-nums text-muted-foreground">{pct}%</span>
            <button
              type="button"
              onClick={shareList}
              aria-label={t("share")}
              className="flex size-8 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary active:scale-95"
            >
              <Share2 className="size-4" aria-hidden />
            </button>
          </div>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Aisle sections */}
      {visibleSections.map((section, index) => (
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
            {section.items.map((item) =>
              itemRow(
                item.ingredientId,
                checked.has(item.ingredientId),
                () => toggle(item.ingredientId),
                () => hide(item.ingredientId),
                item.name,
                `${item.qty} ${unitLabel(item.unit)}`,
              ),
            )}
          </ul>
        </section>
      ))}

      {/* Manual items + add row */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <span className="text-lg" aria-hidden>
            ➕
          </span>
          <h2 className="text-sm font-semibold">{t("manualTitle")}</h2>
          {manual.length > 0 ? (
            <span className="ml-auto text-xs text-muted-foreground">
              {manual.length}
            </span>
          ) : null}
        </div>
        {manual.length > 0 ? (
          <ul className="divide-y divide-border border-b border-border">
            {manual.map((m) =>
              itemRow(
                m.id,
                m.checked,
                () => toggleManual(m.id),
                () => removeManual(m.id),
                m.name,
              ),
            )}
          </ul>
        ) : null}
        <form
          className="flex items-center gap-2 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            addManual();
          }}
        >
          <Input
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            placeholder={t("addPlaceholder")}
            aria-label={t("addPlaceholder")}
            maxLength={60}
            className="h-10"
          />
          <button
            type="submit"
            aria-label={t("addButton")}
            disabled={!newItem.trim()}
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm transition-transform hover:bg-primary-dark active:scale-95 disabled:opacity-50"
          >
            <Plus className="size-5" aria-hidden />
          </button>
        </form>
      </section>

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
