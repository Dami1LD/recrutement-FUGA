import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getRole } from "@/server/role";
import { lister } from "@/server/services/candidats";
import { CONTRAT_LABEL, POSTE_LABEL } from "./labels";
import { ReinitialiserDemo } from "./ReinitialiserDemo";
import { StatutBadge } from "./StatutBadge";

export async function CandidatList() {
  const [candidats, role] = await Promise.all([lister(), getRole()]);
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Candidats ({candidats.length})</h1>
        {role === "RH" && (
          <Link href="/candidats/new" className={buttonVariants({ size: "lg" })}>
            Nouveau
          </Link>
        )}
      </div>
      {candidats.length === 0 ? (
        <p className="text-muted-foreground">Aucun candidat. Lance le seed ou crée une fiche.</p>
      ) : (
        <ul className="space-y-2">
          {candidats.map((c) => (
            <li key={c.id}>
              <Link href={`/candidats/${c.id}`} className="block">
                <Card className="transition-colors hover:bg-muted/50">
                  <CardContent className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium">
                        {c.prenom} {c.nom}
                      </p>
                      <StatutBadge statut={c.statut} />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {c.intitule} · {c.restaurant}
                    </p>
                    <div className="flex gap-1.5">
                      <Badge variant="outline">{POSTE_LABEL[c.poste]}</Badge>
                      <Badge variant="outline">{CONTRAT_LABEL[c.contrat]}</Badge>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <ReinitialiserDemo />
    </section>
  );
}
