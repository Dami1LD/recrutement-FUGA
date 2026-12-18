"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";

/** Vide la base et le bucket puis recharge le seed (après confirmation). */
export function ReinitialiserDemo() {
  const router = useRouter();
  const [enCours, demarrer] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);

  function reinitialiser() {
    if (!window.confirm("Supprimer tous les candidats et recharger les données de démo ?")) return;
    demarrer(async () => {
      const reponse = await fetch("/api/demo/reset", { method: "POST" });
      setErreur(reponse.ok ? null : "Réinitialisation impossible, réessayez.");
      router.push("/");
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      {erreur && <p role="alert" className="text-sm text-destructive">{erreur}</p>}
      <Button type="button" variant="outline" className="h-10 w-full" disabled={enCours} onClick={reinitialiser}>
        {enCours ? "Réinitialisation…" : "Réinitialiser la démo"}
      </Button>
    </div>
  );
}
