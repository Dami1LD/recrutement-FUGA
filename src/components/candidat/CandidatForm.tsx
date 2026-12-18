"use client";

import { useActionState } from "react";
import { creerCandidat, type CreerCandidatState } from "@/app/candidats/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CONTRATS } from "@/domain/types/contrat";
import { POSTES } from "@/domain/types/poste";
import { CONTRAT_LABEL, POSTE_LABEL } from "./labels";

const selectClass =
  "h-10 w-full rounded-lg border border-input bg-background px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm";

type Choix = { valeur: string; label: string };

/** Option « Choisir… » désactivée puis une option par choix. */
function Options({ choix }: { choix: readonly Choix[] }) {
  return (
    <>
      <option value="" disabled>
        Choisir…
      </option>
      {choix.map(({ valeur, label }) => (
        <option key={valeur} value={valeur}>
          {label}
        </option>
      ))}
    </>
  );
}

const CHOIX_POSTES: Choix[] = POSTES.map((p) => ({ valeur: p, label: POSTE_LABEL[p] }));
const CHOIX_CONTRATS: Choix[] = CONTRATS.map((c) => ({ valeur: c, label: CONTRAT_LABEL[c] }));

type Props = { restaurants: { id: string; nom: string }[] };

export function CandidatForm({ restaurants }: Props) {
  const [state, action, pending] = useActionState<CreerCandidatState, FormData>(creerCandidat, null);
  const v = state?.values ?? {};
  const erreurs = state && !state.ok ? (state.error.fields ?? {}) : {};
  const erreurGlobale = state && !state.ok && !state.error.fields ? state.error.message : null;

  const champ = (nom: string, label: string, input: (invalide: boolean) => React.ReactNode) => (
    <div className="space-y-1.5">
      <Label htmlFor={nom}>{label}</Label>
      {input(Boolean(erreurs[nom]))}
      {erreurs[nom] && (
        <p id={`${nom}-erreur`} role="alert" className="text-sm text-destructive">
          {erreurs[nom]}
        </p>
      )}
    </div>
  );
  const aria = (nom: string, invalide: boolean) => ({
    id: nom,
    name: nom,
    "aria-invalid": invalide,
    "aria-describedby": invalide ? `${nom}-erreur` : undefined,
  });

  return (
    <form action={action} className="space-y-4" noValidate>
      {erreurGlobale && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {erreurGlobale}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        {champ("prenom", "Prénom", (i) => (
          <Input {...aria("prenom", i)} defaultValue={v.prenom} autoComplete="off" />
        ))}
        {champ("nom", "Nom", (i) => <Input {...aria("nom", i)} defaultValue={v.nom} autoComplete="off" />)}
      </div>
      {champ("email", "E-mail", (i) => (
        <Input {...aria("email", i)} type="email" inputMode="email" defaultValue={v.email} />
      ))}
      {champ("telephone", "Téléphone", (i) => (
        <Input {...aria("telephone", i)} type="tel" inputMode="tel" defaultValue={v.telephone} placeholder="06 12 34 56 78" />
      ))}
      {champ("restaurantId", "Restaurant", (i) => (
        <select {...aria("restaurantId", i)} defaultValue={v.restaurantId ?? ""} className={selectClass}>
          <Options choix={restaurants.map((r) => ({ valeur: r.id, label: r.nom }))} />
        </select>
      ))}
      <div className="grid grid-cols-2 gap-3">
        {champ("poste", "Poste", (i) => (
          <select {...aria("poste", i)} defaultValue={v.poste ?? ""} className={selectClass}>
            <Options choix={CHOIX_POSTES} />
          </select>
        ))}
        {champ("contrat", "Contrat", (i) => (
          <select {...aria("contrat", i)} defaultValue={v.contrat ?? ""} className={selectClass}>
            <Options choix={CHOIX_CONTRATS} />
          </select>
        ))}
      </div>
      {champ("intitule", "Intitulé du poste", (i) => (
        <Input {...aria("intitule", i)} defaultValue={v.intitule} placeholder="Commis de cuisine" />
      ))}
      {champ("notes", "Notes", (i) => <Textarea {...aria("notes", i)} defaultValue={v.notes} rows={3} />)}
      {champ("cv", "CV (PDF, 2 Mo max, facultatif)", (i) => (
        <Input {...aria("cv", i)} type="file" accept="application/pdf" />
      ))}
      <Button type="submit" size="lg" className="h-11 w-full" disabled={pending}>
        {pending ? "Création…" : "Créer la fiche"}
      </Button>
    </form>
  );
}
