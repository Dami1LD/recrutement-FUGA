import { CopierBouton } from "./CopierBouton";

/** Payload affiché tel qu'il serait envoyé (jamais envoyé : Skello et Payfit ne sont pas appelés). */
export function JsonPreview({ titre, data, copiable = false }: { titre: string; data: unknown; copiable?: boolean }) {
  const json = JSON.stringify(data, null, 2);
  return (
    <section className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">{titre}</h3>
        {copiable && <CopierBouton texte={json} />}
      </div>
      <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-xs leading-relaxed">{json}</pre>
    </section>
  );
}
