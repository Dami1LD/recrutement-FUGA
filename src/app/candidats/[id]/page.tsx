import { CandidatDetail } from "@/components/candidat/CandidatDetail";

export default async function Page({ params, searchParams }: PageProps<"/candidats/[id]">) {
  const [{ id }, { cv }] = await Promise.all([params, searchParams]);
  return <CandidatDetail id={id} cvEchec={cv === "echec"} />;
}
