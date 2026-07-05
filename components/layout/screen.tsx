import { cn } from "@/lib/utils";

/** Consistent page container: mobile-first column with standard padding. */
export function Screen({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <main className={cn("flex flex-1 flex-col gap-6 px-5 py-6", className)}>
      {children}
    </main>
  );
}
