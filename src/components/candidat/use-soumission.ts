"use client";

import { useState, useTransition } from "react";
import type { ErreursChamps } from "@/domain/errors";
import type { ActionResult } from "@/server/safe-action";

type Echec = { message: string; fields: ErreursChamps };

/** Appelle une server action sans rechargement : état d'attente + erreur (message global et par champ). */
export function useSoumission() {
  const [enCours, demarrer] = useTransition();
  const [echec, setEchec] = useState<Echec | null>(null);

  const soumettre = (appel: () => Promise<ActionResult<null>>) =>
    demarrer(async () => {
      const r = await appel();
      setEchec(r.ok ? null : { message: r.error.message, fields: r.error.fields ?? {} });
    });

  return { enCours, soumettre, echec, erreur: (champ: string) => echec?.fields[champ] };
}
