/** Payload affiché tel qu'il serait envoyé (jamais envoyé : Skello et Payfit ne sont pas appelés). */
export function JsonPreview({ titre, data }: { titre: string; data: unknown }) {
  return (
    <details open className="space-y-1.5">
      <summary className="cursor-pointer text-sm font-medium">{titre}</summary>
      <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-xs leading-relaxed">{JSON.stringify(data, null, 2)}</pre>
    </details>
  );
}
