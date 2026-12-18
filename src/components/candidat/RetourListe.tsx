import Link from "next/link";

export function RetourListe() {
  return (
    <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground underline-offset-4 hover:underline">
      ← Retour à la liste
    </Link>
  );
}
