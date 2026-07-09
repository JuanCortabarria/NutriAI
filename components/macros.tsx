import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

type MacroTilesProps = {
  kcal?: number | null;
  protein?: number | null;
  carbs?: number | null;
  fat?: number | null;
};

/** Per-serving macro tiles with the app's semantic macro colors. */
export function MacroTiles({ kcal, protein, carbs, fat }: MacroTilesProps) {
  const t = useTranslations("recipe");
  const tiles = [
    { value: kcal, label: t("kcal"), unit: "", color: "text-primary" },
    { value: protein, label: t("protein"), unit: "g", color: "text-protein" },
    { value: carbs, label: t("carbs"), unit: "g", color: "text-carbs" },
    { value: fat, label: t("fat"), unit: "g", color: "text-fat" },
  ].filter((tile) => tile.value != null);

  if (tiles.length === 0) return null;

  return (
    <div className="grid grid-cols-4 gap-2">
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className="rounded-xl border border-border bg-card px-2 py-3 text-center"
        >
          <p className={cn("text-base font-semibold tabular-nums", tile.color)}>
            {tile.value}
            {tile.unit}
          </p>
          <p className="mt-0.5 text-[11px] leading-tight text-muted-foreground">
            {tile.label}
          </p>
        </div>
      ))}
    </div>
  );
}
