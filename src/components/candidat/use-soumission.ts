"use client";

import { useState, useTransition } from "react";
import type { ErreursChamps } from "@/domain/errors";
import type { ActionResult } from "@/server/safe-action";

type Echec = { message: string; fields: ErreursChamps };

/** Appelle une server action sans rechargement : état d'attente + erreur (message global et par champ). `surSucces` reçoit les données de l'action. */
export function useSoumission() {
  const [enCours, demarrer] = useTransition();
  const [echec, setEchec] = useState<Echec | null>(null);

  const soumettre = <T,>(appel: () => Promise<ActionResult<T>>, surSucces?: (data: T) => void) =>
    demarrer(async () => {
      const r = await appel();
      setEchec(r.ok ? null : { message: r.error.message, fields: r.error.fields ?? {} });
      if (r.ok) surSucces?.(r.data);
    });

  return { enCours, soumettre, echec, erreur: (champ: string) => echec?.fields[champ] };
}
