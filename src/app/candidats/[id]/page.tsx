import { CandidatDetail } from "@/components/candidat/CandidatDetail";

/** Génération IA (2 × 25 s) et transcription audio (50 s) tournent dans des server actions de cette page. */
export const maxDuration = 60;

export default async function Page({ params, searchParams }: PageProps<"/candidats/[id]">) {
  const [{ id }, { cv }] = await Promise.all([params, searchParams]);
  return <CandidatDetail id={id} cvEchec={cv === "echec"} />;
}
