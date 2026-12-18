import { Label } from "@/components/ui/label";

type Props = { nom: string; label: string; erreur?: string; children: React.ReactNode };

/** Libellé + contrôle + message d'erreur. Le contrôle reçoit `id={nom}` et `aria-invalid`. */
export function Champ({ nom, label, erreur, children }: Props) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={nom}>{label}</Label>
      {children}
      <ErreurChamp nom={nom} erreur={erreur} />
    </div>
  );
}

/** Message d'erreur d'un champ, référencé par `aria-describedby` via `ariaChamp`. */
export function ErreurChamp({ nom, erreur }: { nom: string; erreur?: string }) {
  if (!erreur) return null;
  return (
    <p id={`${nom}-erreur`} role="alert" className="text-sm text-destructive">
      {erreur}
    </p>
  );
}

/** Erreur globale d'un formulaire, affichée seulement si aucune erreur n'est rattachée à un champ. */
export function ErreurFormulaire({ echec }: { echec: { message: string; fields: object } | null }) {
  if (!echec || Object.keys(echec.fields).length > 0) return null;
  return (
    <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
      {echec.message}
    </p>
  );
}

export const ariaChamp = (nom: string, erreur?: string) => ({
  id: nom,
  name: nom,
  "aria-invalid": Boolean(erreur),
  "aria-describedby": erreur ? `${nom}-erreur` : undefined,
});
