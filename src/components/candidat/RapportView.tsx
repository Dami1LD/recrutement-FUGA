import type { Rapport, RapportPoint } from "@/domain/schemas/rapport";

function Point({ point }: { point: RapportPoint }) {
  return (
    <>
      {point.texte}
      {point.citation && <q className="block text-xs text-muted-foreground">{point.citation}</q>}
    </>
  );
}

function Liste({ titre, points }: { titre: string; points: RapportPoint[] }) {
  return (
    <section>
      <h3 className="font-medium">{titre}</h3>
      {points.length === 0 ? (
        <p className="text-muted-foreground">Aucun</p>
      ) : (
        <ul className="list-disc space-y-1 pl-5">
          {points.map((p, i) => (
            <li key={i}>
              <Point point={p} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Simple({ titre, point }: { titre: string; point: RapportPoint }) {
  return (
    <section>
      <h3 className="font-medium">{titre}</h3>
      <p>
        <Point point={point} />
      </p>
    </section>
  );
}

/** Rapport d'entretien en lecture seule. Texte brut : aucun HTML injecté, même venant de l'IA. */
export function RapportView({ rapport }: { rapport: Rapport }) {
  return (
    <div className="space-y-3 text-sm">
      <Liste titre="Points forts" points={rapport.points_forts} />
      <Liste titre="Points de vigilance" points={rapport.points_vigilance} />
      <Simple titre="Expérience" point={rapport.experience} />
      <Simple titre="Disponibilités" point={rapport.disponibilites} />
    </div>
  );
}
