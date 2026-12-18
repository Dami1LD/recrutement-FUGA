import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { estFinal } from "@/domain/statuts";
import { signedUrl } from "@/server/integrations/storage";
import { log, mesurer } from "@/server/log";
import { getRole } from "@/server/role";
import { obtenir } from "@/server/services/candidats";
import { obtenirDebrief } from "@/server/services/debrief";
import { obtenirGenerationsRestantes, obtenirRapport } from "@/server/services/entretien";
import { obtenirEssai } from "@/server/services/essai";
import { DebriefCard } from "./DebriefCard";
import { EntretienForm } from "./EntretienForm";
import { EssaiCard } from "./EssaiCard";
import { RapportView } from "./RapportView";
import { RefusForm } from "./RefusForm";
import { RetourListe } from "./RetourListe";
import { ValidationCard } from "./ValidationCard";
import { CONTRAT_LABEL, POSTE_LABEL, PROCHAINE_ETAPE, ROLE_LABEL } from "./labels";
import { StatutBadge } from "./StatutBadge";
import { StepTimeline } from "./StepTimeline";

async function lienCv(path: string | null): Promise<string | null> {
  if (!path) return null;
  try {
    return await signedUrl(path);
  } catch (e) {
    log("cv_url_echec", { erreur: String(e) });
    return null;
  }
}

export async function CandidatDetail({ id, cvEchec }: { id: string; cvEchec: boolean }) {
  const c = await mesurer("fiche_candidat", obtenir(id));
  if (!c) notFound();
  const [cvUrl, role, rapport, generationsRestantes, essai, debrief] = await Promise.all([
    mesurer("fiche_cv_url", lienCv(c.cvPath)),
    getRole(),
    mesurer("fiche_rapport", obtenirRapport(id)),
    mesurer("fiche_generations", obtenirGenerationsRestantes(id)),
    mesurer("fiche_essai", obtenirEssai(id)),
    mesurer("fiche_debrief", obtenirDebrief(id)),
  ]);
  const saisieEntretien = role === "TERRAIN" && (c.statut === "APPEL_RH" || c.statut === "ENTRETIEN_FAIT");
  const suite = PROCHAINE_ETAPE[c.statut];

  return (
    <article className="space-y-4">
      <RetourListe />
      <header className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">
            {c.prenom} {c.nom}
          </h1>
          <p className="text-sm text-muted-foreground">
            {c.intitule} · {c.restaurant}
          </p>
        </div>
        <StatutBadge statut={c.statut} />
      </header>

      {cvEchec && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          CV non enregistré, réessayer. La fiche a bien été créée.
        </p>
      )}

      <Card>
        <CardContent>
          <StepTimeline statut={c.statut} />
        </CardContent>
      </Card>

      {c.statut === "REFUSE" && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Refusé : {c.motifRefus}</p>
      )}
      {suite && (
        <p className="rounded-lg bg-muted p-3 text-sm">
          Prochaine étape ({ROLE_LABEL[suite.role]}) : <strong>{suite.texte}</strong>
        </p>
      )}

      <Card>
        <CardContent className="space-y-2 text-sm">
          <div className="flex gap-1.5">
            <Badge variant="outline">{POSTE_LABEL[c.poste]}</Badge>
            <Badge variant="outline">{CONTRAT_LABEL[c.contrat]}</Badge>
          </div>
          <p>
            <a className="underline" href={`mailto:${c.email}`}>
              {c.email}
            </a>
          </p>
          <p>
            <a className="underline" href={`tel:${c.telephone}`}>
              {c.telephone}
            </a>
          </p>
          {c.notes && <p className="whitespace-pre-wrap text-muted-foreground">{c.notes}</p>}
          <p>
            {cvUrl ? (
              <a className="underline" href={cvUrl} target="_blank" rel="noopener noreferrer">
                Voir le CV (lien valable 5 min)
              </a>
            ) : (
              <span className="text-muted-foreground">Pas de CV</span>
            )}
          </p>
        </CardContent>
      </Card>

      {saisieEntretien && (
        <Card>
          <CardHeader>
            <CardTitle>Entretien et essai</CardTitle>
          </CardHeader>
          <CardContent>
            <EntretienForm
              candidatId={c.id}
              initial={rapport}
              generationsRestantes={c.statut === "APPEL_RH" ? generationsRestantes : null}
            />
          </CardContent>
        </Card>
      )}

      {rapport && !saisieEntretien && (
        <Card>
          <CardHeader>
            <CardTitle>Rapport d&apos;entretien</CardTitle>
          </CardHeader>
          <CardContent>
            <RapportView rapport={rapport} />
          </CardContent>
        </Card>
      )}

      {essai && <EssaiCard candidatId={c.id} candidat={c} statut={c.statut} role={role} essai={essai} />}

      <DebriefCard candidatId={c.id} contrat={c.contrat} statut={c.statut} role={role} debrief={debrief} />
      <ValidationCard candidatId={c.id} candidat={c} statut={c.statut} role={role} />
      {!estFinal(c.statut) && <RefusForm candidatId={c.id} />}
    </article>
  );
}
