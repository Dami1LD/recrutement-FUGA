import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateHeureParis, versDatetimeLocal } from "@/domain/dates";
import { buildSkelloShift } from "@/domain/payloads/skello";
import type { CandidatResume } from "@/domain/types/candidat";
import type { Role } from "@/domain/types/role";
import type { Statut } from "@/domain/types/statut";
import { EssaiForm } from "./EssaiForm";
import { JsonPreview } from "./JsonPreview";

type Props = {
  candidatId: string;
  candidat: CandidatResume;
  statut: Statut;
  role: Role;
  essai: { debut: Date; fin: Date; rappelEnvoyeAt: Date | null };
};

export function EssaiCard({ candidatId, candidat, statut, role, essai }: Props) {
  const modifiable = statut === "ESSAI_PLANIFIE" && role === "TERRAIN";
  return (
    <Card>
      <CardHeader>
        <CardTitle>Essai</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p>
          {formatDateHeureParis(essai.debut)} → {formatDateHeureParis(essai.fin)}
        </p>
        <p className="text-muted-foreground">
          {essai.rappelEnvoyeAt ? `Rappel Slack envoyé le ${formatDateHeureParis(essai.rappelEnvoyeAt)}` : "Rappel Slack non envoyé"}
        </p>
        {modifiable && (
          <EssaiForm
            candidatId={candidatId}
            defaut={{ debut: versDatetimeLocal(essai.debut), fin: versDatetimeLocal(essai.fin) }}
          />
        )}
        <JsonPreview titre="Payload Skello (affiché, non envoyé)" data={buildSkelloShift({ ...candidat, debut: essai.debut, fin: essai.fin })} />
      </CardContent>
    </Card>
  );
}
