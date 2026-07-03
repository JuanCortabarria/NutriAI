import { notFound } from "next/navigation";

// Catch-all for unmatched localized routes -> renders [locale]/not-found.tsx.
export default function CatchAllPage() {
  notFound();
}
