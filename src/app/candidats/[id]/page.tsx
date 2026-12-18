import { CandidatDetail } from "@/components/candidat/CandidatDetail";

/** La génération IA tourne dans une server action de cette page : jusqu'à 25 s de timeout LLM. */
export const maxDuration = 60;

export default async function Page({ params, searchParams }: PageProps<"/candidats/[id]">) {
  const [{ id }, { cv }] = await Promise.all([params, searchParams]);
  return <CandidatDetail id={id} cvEchec={cv === "echec"} />;
}
