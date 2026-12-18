"use client";

import { useState } from "react";
import { validerEntretien } from "@/app/candidats/[id]/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AlerteCitation } from "@/domain/citations";
import { NON_MENTIONNE, type Rapport, type RapportPoint } from "@/domain/schemas/rapport";
import { ErreurChamp, ErreurFormulaire } from "./Champ";
import { EssaiFields, lireEssai } from "./EssaiFields";
import { GenerateurRapport } from "./GenerateurRapport";
import { useSoumission } from "./use-soumission";

type CodeAlerte = AlerteCitation["code"];

/** Point en cours de saisie : la citation vide vaut « pas de citation ». `alerte` : vérification de la citation IA, levée dès que la citation est modifiée. */
type Saisie = { texte: string; citation: string; alerte?: CodeAlerte };

const ALERTE_LABEL: Record<CodeAlerte, string> = {
  CITATION_INTROUVABLE: "citation introuvable dans la transcription",
  CITATION_MANQUANTE: "citation manquante",
  CITATION_TROP_COURTE: "citation trop courte pour être vérifiée",
};

const versSaisie = (p?: RapportPoint, alerte?: CodeAlerte): Saisie => ({
  texte: p?.texte ?? "",
  citation: p?.citation ?? "",
  alerte,
});
const versPoint = ({ texte, citation }: Saisie): RapportPoint => ({ texte: texte.trim(), citation: citation.trim() || null });
const NON_RENSEIGNE: RapportPoint = { texte: NON_MENTIONNE, citation: null };

const listeSaisie = (points?: RapportPoint[], alertes: Map<string, CodeAlerte> = new Map(), cle = ""): Saisie[] =>
  points?.length ? points.map((p, i) => versSaisie(p, alertes.get(`${cle}.${i}`))) : [versSaisie()];

function PointFields({ nom, valeur, onChange }: { nom: string; valeur: Saisie; onChange: (s: Saisie) => void }) {
  return (
    <div className="space-y-1.5">
      <Input
        aria-label={`${nom} : texte`}
        value={valeur.texte}
        onChange={(e) => onChange({ ...valeur, texte: e.target.value })}
      />
      <Input
        aria-label={`${nom} : citation de l'entretien (facultatif)`}
        placeholder="Citation de l'entretien (facultatif)"
        className="text-muted-foreground"
        value={valeur.citation}
        onChange={(e) => onChange({ ...valeur, citation: e.target.value, alerte: undefined })}
      />
      {valeur.alerte && (
        <p role="status" className="text-xs text-amber-800">
          ⚠️ {ALERTE_LABEL[valeur.alerte]}
        </p>
      )}
    </div>
  );
}

type SectionProps = { nom: string; label: string; erreur?: string; valeur: Saisie; onChange: (s: Saisie) => void };

function PointSection({ nom, label, erreur, valeur, onChange }: SectionProps) {
  return (
    <fieldset className="space-y-1.5" aria-invalid={Boolean(erreur)}>
      <legend className="text-sm font-medium">{label}</legend>
      <PointFields nom={label} valeur={valeur} onChange={onChange} />
      <ErreurChamp nom={nom} erreur={erreur} />
    </fieldset>
  );
}

type ListeProps = { nom: string; label: string; erreur?: string; valeur: Saisie[]; onChange: (v: Saisie[]) => void };

function ListeEditor({ nom, label, erreur, valeur, onChange }: ListeProps) {
  return (
    <fieldset className="space-y-2" aria-invalid={Boolean(erreur)}>
      <legend className="text-sm font-medium">{label}</legend>
      {valeur.map((s, i) => (
        <div key={i} className="flex items-start gap-2">
          <div className="flex-1">
            <PointFields
              nom={`${label} ${i + 1}`}
              valeur={s}
              onChange={(n) => onChange(valeur.map((x, j) => (j === i ? n : x)))}
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Retirer ${label} ${i + 1}`}
            onClick={() => onChange(valeur.filter((_, j) => j !== i))}
          >
            ✕
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...valeur, versSaisie()])}>
        + Ajouter
      </Button>
      <ErreurChamp nom={nom} erreur={erreur} />
    </fieldset>
  );
}

/** `generationsRestantes` : null masque la génération IA (hors statut APPEL_RH). */
type Props = { candidatId: string; initial: Rapport | null; generationsRestantes: number | null };

/** Saisie du rapport d'entretien (vide, ou pré-rempli) et de la date d'essai. */
export function EntretienForm({ candidatId, initial, generationsRestantes }: Props) {
  const { enCours, soumettre, echec, erreur } = useSoumission();
  const [forts, setForts] = useState(() => listeSaisie(initial?.points_forts));
  const [vigilance, setVigilance] = useState(() => listeSaisie(initial?.points_vigilance));
  const [experience, setExperience] = useState(() => versSaisie(initial?.experience ?? NON_RENSEIGNE));
  const [dispos, setDispos] = useState(() => versSaisie(initial?.disponibilites ?? NON_RENSEIGNE));

  const appliquerRapportIA = (r: Rapport, alertes: AlerteCitation[]) => {
    const parChemin = new Map(alertes.map((a) => [a.chemin, a.code]));
    setForts(listeSaisie(r.points_forts, parChemin, "points_forts"));
    setVigilance(listeSaisie(r.points_vigilance, parChemin, "points_vigilance"));
    setExperience(versSaisie(r.experience, parChemin.get("experience")));
    setDispos(versSaisie(r.disponibilites, parChemin.get("disponibilites")));
  };

  const rapport = (): Rapport => ({
    points_forts: forts.filter((s) => s.texte.trim()).map(versPoint),
    points_vigilance: vigilance.filter((s) => s.texte.trim()).map(versPoint),
    experience: versPoint(experience),
    disponibilites: versPoint(dispos),
  });

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const essai = lireEssai(e.currentTarget);
        soumettre(() => validerEntretien(candidatId, rapport(), essai));
      }}
    >
      {generationsRestantes !== null && (
        <GenerateurRapport candidatId={candidatId} restantes={generationsRestantes} onGenere={appliquerRapportIA} />
      )}
      <ErreurFormulaire echec={echec} />
      <ListeEditor nom="points_forts" label="Points forts" erreur={erreur("points_forts")} valeur={forts} onChange={setForts} />
      <ListeEditor nom="points_vigilance" label="Points de vigilance" erreur={erreur("points_vigilance")} valeur={vigilance} onChange={setVigilance} />
      <PointSection nom="experience" label="Expérience" erreur={erreur("experience")} valeur={experience} onChange={setExperience} />
      <PointSection nom="disponibilites" label="Disponibilités" erreur={erreur("disponibilites")} valeur={dispos} onChange={setDispos} />
      <EssaiFields erreur={erreur} />
      <Button type="submit" size="lg" className="h-11 w-full" disabled={enCours}>
        {enCours ? "Enregistrement…" : "Valider l'entretien et planifier l'essai"}
      </Button>
    </form>
  );
}
