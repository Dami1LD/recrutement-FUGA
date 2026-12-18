"use client";

import { validerRH } from "@/app/candidats/[id]/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Champ, ErreurFormulaire, ariaChamp } from "./Champ";
import { lireNombre, lireTexte } from "./saisie";
import { useSoumission } from "./use-soumission";

/** Informations administratives (débrief positif) : la validation est bloquée tant que tout n'est pas valide. */
export function AdminForm({ candidatId }: { candidatId: string }) {
  const { enCours, soumettre, echec, erreur } = useSoumission();
  const champ = (nom: string, label: string, input: React.ReactNode) => (
    <Champ nom={nom} label={label} erreur={erreur(nom)}>
      {input}
    </Champ>
  );

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const saisie = {
          dateNaissance: lireTexte(data, "dateNaissance"),
          adresse: lireTexte(data, "adresse"),
          nir: lireTexte(data, "nir"),
          iban: lireTexte(data, "iban"),
          salaireHoraire: lireNombre(data, "salaireHoraire"),
        };
        soumettre(() => validerRH(candidatId, saisie));
      }}
    >
      <ErreurFormulaire echec={echec} />
      {champ("dateNaissance", "Date de naissance", <Input {...ariaChamp("dateNaissance", erreur("dateNaissance"))} type="date" />)}
      {champ("adresse", "Adresse", <Input {...ariaChamp("adresse", erreur("adresse"))} autoComplete="off" />)}
      {champ("nir", "N° de sécurité sociale (15 chiffres)", <Input {...ariaChamp("nir", erreur("nir"))} inputMode="numeric" autoComplete="off" />)}
      {champ("iban", "IBAN", <Input {...ariaChamp("iban", erreur("iban"))} autoComplete="off" />)}
      {champ(
        "salaireHoraire",
        "Salaire horaire brut (€)",
        <Input {...ariaChamp("salaireHoraire", erreur("salaireHoraire"))} inputMode="decimal" placeholder="12,50" />,
      )}
      <Button type="submit" size="lg" className="h-11 w-full" disabled={enCours}>
        {enCours ? "Validation…" : "Valider et générer la fiche Payfit"}
      </Button>
    </form>
  );
}
