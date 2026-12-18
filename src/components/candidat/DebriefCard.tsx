import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Contrat } from "@/domain/types/contrat";
import type { Role } from "@/domain/types/role";
import type { Statut } from "@/domain/types/statut";
import type { obtenirDebrief } from "@/server/services/debrief";
import { DebriefForm } from "./DebriefForm";

type Debrief = NonNullable<Awaited<ReturnType<typeof obtenirDebrief>>>;
type Props = { candidatId: string; contrat: Contrat; statut: Statut; role: Role; debrief: Debrief | null };

const periode = (d: Debrief) => [d.dateDebut && `du ${d.dateDebut}`, d.dateFin && `au ${d.dateFin}`].filter(Boolean).join(" ");

function DebriefLecture({ debrief }: { debrief: Debrief }) {
  return (
    <>
      <Badge variant={debrief.decision ? "default" : "destructive"}>{debrief.decision ? "Embauche" : "Pas d'embauche"}</Badge>
      <p className="whitespace-pre-wrap">{debrief.explication}</p>
      {debrief.decision && (
        <p className="text-muted-foreground">
          {periode(debrief)}
          {debrief.heuresSemaine ? ` · ${debrief.heuresSemaine} h/semaine` : ""}
        </p>
      )}
    </>
  );
}

/** Formulaire de débrief pour le Terrain tant que l'essai n'est pas débriefé, lecture seule ensuite. */
export function DebriefCard({ candidatId, contrat, statut, role, debrief }: Props) {
  const saisie = statut === "ESSAI_PLANIFIE" && role === "TERRAIN";
  if (!saisie && !debrief) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Débrief de l&apos;essai</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {saisie && <DebriefForm candidatId={candidatId} contrat={contrat} />}
        {!saisie && debrief && <DebriefLecture debrief={debrief} />}
      </CardContent>
    </Card>
  );
}
