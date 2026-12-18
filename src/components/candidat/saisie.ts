/** Valeur texte d'un champ de formulaire (« » si absent). */
export const lireTexte = (data: FormData, nom: string): string => String(data.get(nom) ?? "").trim();

/** Nombre saisi au clavier (virgule acceptée) ; undefined si vide ou illisible, pour que le schéma réponde « obligatoire ». */
export function lireNombre(data: FormData, nom: string): number | undefined {
  const brut = lireTexte(data, nom).replace(",", ".");
  const n = Number(brut);
  return brut === "" || Number.isNaN(n) ? undefined : n;
}
