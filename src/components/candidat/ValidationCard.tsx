import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CandidatContact } from "@/domain/types/candidat";
import type { Role } from "@/domain/types/role";
import type { Statut } from "@/domain/types/statut";
import { obtenirDebrief } from "@/server/services/debrief";
import { obtenirPayfit } from "@/server/services/validation";
import { AdminForm } from "./AdminForm";
import { JsonPreview } from "./JsonPreview";

type Props = { candidatId: string; candidat: CandidatContact; statut: Statut; role: Role };

/** Étape RH : formulaire admin ; payload Payfit une fois validé. */
export async function ValidationCard({ candidatId, candidat, statut, role }: Props) {
  if (statut === "VALIDE_RH") {
    const payfit = await obtenirPayfit(candidatId, candidat);
    return payfit && <JsonPreview titre="Payload Payfit (affiché, non envoyé)" data={payfit} copiable />;
  }
  if (statut !== "DEBRIEF_FAIT" || role !== "RH") return null;

  const debrief = await obtenirDebrief(candidatId);
  if (!debrief?.decision) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Validation RH</CardTitle>
      </CardHeader>
      <CardContent><AdminForm candidatId={candidatId} /></CardContent>
    </Card>
  );
}
