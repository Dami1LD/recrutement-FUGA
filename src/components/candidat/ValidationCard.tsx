import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CandidatContact } from "@/domain/types/candidat";
import type { Role } from "@/domain/types/role";
import type { Statut } from "@/domain/types/statut";
import { obtenirDebrief } from "@/server/services/debrief";
import { obtenirPayfit } from "@/server/services/validation";
import { AdminForm } from "./AdminForm";
import { ClotureForm } from "./ClotureForm";
import { JsonPreview } from "./JsonPreview";

type Props = { candidatId: string; candidat: CandidatContact; statut: Statut; role: Role };

/** Étape RH : formulaire admin (débrief oui) ou clôture (débrief non) ; payload Payfit une fois validé. */
export async function ValidationCard({ candidatId, candidat, statut, role }: Props) {
  if (statut === "VALIDE_RH") {
    const payfit = await obtenirPayfit(candidatId, candidat);
    return payfit && <JsonPreview titre="Payload Payfit (affiché, non envoyé)" data={payfit} copiable />;
  }
  if (statut !== "DEBRIEF_FAIT" || role !== "RH") return null;

  const debrief = await obtenirDebrief(candidatId);
  if (!debrief) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{debrief.decision ? "Validation RH" : "Clôture"}</CardTitle>
      </CardHeader>
      <CardContent>{debrief.decision ? <AdminForm candidatId={candidatId} /> : <ClotureForm candidatId={candidatId} />}</CardContent>
    </Card>
  );
}
