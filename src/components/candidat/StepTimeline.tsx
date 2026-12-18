import { STATUTS, type Statut } from "@/domain/types/statut";
import { STATUT_LABEL } from "./labels";

const ETAPES = STATUTS.filter((s) => s !== "REFUSE");

function pastilleClass(fait: boolean, actif: boolean): string {
  if (fait) return "bg-emerald-600 text-white";
  if (actif) return "bg-foreground text-background";
  return "bg-muted text-muted-foreground";
}

/** Frise des 5 étapes. Un refus n'est pas une étape : toutes restent grisées, le motif est affiché à part. */
export function StepTimeline({ statut }: { statut: Statut }) {
  const courant = (ETAPES as readonly Statut[]).indexOf(statut);
  return (
    <ol className="flex items-start gap-1" aria-label="Avancement du candidat">
      {ETAPES.map((etape, i) => {
        const fait = courant > i || statut === "VALIDE_RH";
        const actif = courant === i && statut !== "VALIDE_RH";
        return (
          <li
            key={etape}
            className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center"
            aria-current={actif ? "step" : undefined}
          >
            <span
              className={`flex size-7 items-center justify-center rounded-full text-xs font-semibold ${pastilleClass(fait, actif)}`}
            >
              {fait ? "✓" : i + 1}
            </span>
            <span className={`text-[11px] leading-tight ${actif ? "font-semibold" : "text-muted-foreground"}`}>
              {STATUT_LABEL[etape]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
