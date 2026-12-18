import type { Rapport } from "../../domain/schemas/rapport";

/** Rapport saisi à la main : pas de transcription, donc pas de citations. */
export function rapportManuel(experience: string, disponibilites: string): Rapport {
  return {
    points_forts: [{ texte: "Expérience concrète du service", citation: null }],
    points_vigilance: [],
    experience: { texte: experience, citation: null },
    disponibilites: { texte: disponibilites, citation: null },
  };
}

/** Sortie réelle de Gemini sur fixtures/transcriptions/01-ines-commis-cuisine.txt (citations vérifiées). */
export const RAPPORT_IA_INES: Rapport = {
  points_forts: [
    { texte: "Elle fait preuve de ponctualité.", citation: "Je suis toujours à l'heure, mon chef me le disait souvent." },
    {
      texte: "Elle maintient le rythme pendant les services denses.",
      citation: "Et je tiens bien la cadence pendant les coups de feu, on faisait jusqu'à deux cents couverts le samedi soir.",
    },
  ],
  points_vigilance: [
    { texte: "Elle n'apprécie pas les horaires coupés.", citation: "Honnêtement, les horaires coupés." },
    {
      texte: "Elle ne possède pas de voiture et dépend du bus, ce qui complique les fins de service après 23h.",
      citation: "Je n'ai pas de voiture, je rentre en bus, donc après 23h c'est compliqué pour moi.",
    },
  ],
  experience: {
    texte:
      "Elle est titulaire d'un CAP cuisine obtenu à Paris et a travaillé pendant deux ans comme commis de cuisine à la brasserie Le Zinc, principalement au garde-manger et occasionnellement au chaud.",
    citation:
      "J'ai fait deux ans en brigade à la brasserie Le Zinc, comme commis de cuisine. J'étais surtout au poste garde-manger, et un peu au chaud le week-end quand on manquait de monde. Avant ça, j'ai passé un CAP cuisine à Paris.",
  },
  disponibilites: {
    texte:
      "Elle est disponible du mardi au dimanche à partir du 4 janvier, avec le souhait de ne pas terminer après 23h pour des raisons de transport.",
    citation: "Je suis disponible du mardi au dimanche, mais je préfère finir avant 23h à cause du dernier bus. Je peux commencer dès le 4 janvier.",
  },
};

/** Rapport validé par l'humain : la sortie IA avec une reformulation (la version brute reste conservée à côté). */
export const RAPPORT_VALIDE_INES: Rapport = {
  ...RAPPORT_IA_INES,
  points_vigilance: [
    { texte: "Préfère les horaires continus (pas de coupure).", citation: "Honnêtement, les horaires coupés." },
    RAPPORT_IA_INES.points_vigilance[1],
  ],
};
