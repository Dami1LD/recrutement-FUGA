import { Input } from "@/components/ui/input";
import { Champ, ariaChamp } from "./Champ";

/** Valeurs brutes des champs datetime-local (heure de Paris). */
export type SaisieEssai = { debut: string; fin: string };

type Props = {
  defaut?: SaisieEssai;
  erreur: (champ: keyof SaisieEssai) => string | undefined;
};

/** Début et fin d'essai (heure de Paris), lus par nom via FormData. */
export function EssaiFields({ defaut, erreur }: Props) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Champ nom="debut" label="Début de l'essai" erreur={erreur("debut")}>
        <Input {...ariaChamp("debut", erreur("debut"))} type="datetime-local" defaultValue={defaut?.debut} required />
      </Champ>
      <Champ nom="fin" label="Fin de l'essai" erreur={erreur("fin")}>
        <Input {...ariaChamp("fin", erreur("fin"))} type="datetime-local" defaultValue={defaut?.fin} required />
      </Champ>
    </div>
  );
}

export function lireEssai(form: HTMLFormElement): SaisieEssai {
  const data = new FormData(form);
  return { debut: String(data.get("debut") ?? ""), fin: String(data.get("fin") ?? "") };
}
