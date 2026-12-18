import Link from "next/link";
import { getRole } from "@/server/role";
import { listerRestaurants } from "@/server/services/candidats";
import { CandidatForm } from "./CandidatForm";
import { RetourListe } from "./RetourListe";

export async function CandidatNew() {
  const role = await getRole();
  if (role !== "RH") {
    return (
      <p className="rounded-lg bg-muted p-4">
        La création de fiche est réservée au rôle RH. Change de rôle en haut de page, ou{" "}
        <Link href="/" className="underline">
          retourne à la liste
        </Link>
        .
      </p>
    );
  }
  return (
    <section className="space-y-4">
      <RetourListe />
      <h1 className="text-xl font-semibold">Nouveau candidat</h1>
      <CandidatForm restaurants={await listerRestaurants()} />
    </section>
  );
}
