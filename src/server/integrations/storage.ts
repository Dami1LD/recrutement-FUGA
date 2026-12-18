import { createClient } from "@supabase/supabase-js";

export const CV_BUCKET = "cvs";

const TIMEOUT_MS = 8_000;

/** Sans délai, un Storage qui ne répond pas bloque la page jusqu'aux 60 s de Vercel. */
const fetchAvecDelai: typeof fetch = (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });

const client = () =>
  createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
    global: { fetch: fetchAvecDelai },
  });

export async function upload(path: string, bytes: Uint8Array): Promise<void> {
  const { error } = await client()
    .storage.from(CV_BUCKET)
    .upload(path, bytes, { contentType: "application/pdf", upsert: true });
  if (error) throw error;
}

export async function signedUrl(path: string): Promise<string> {
  const { data, error } = await client().storage.from(CV_BUCKET).createSignedUrl(path, 300);
  if (error) throw error;
  return data.signedUrl;
}

/** Vide le bucket (un niveau de dossiers : cvs/{candidatId}/{fichier}). */
export async function viderBucket(): Promise<void> {
  const bucket = client().storage.from(CV_BUCKET);
  const { data: dossiers, error } = await bucket.list("", { limit: 1000 });
  if (error) throw error;
  const paths: string[] = [];
  for (const d of dossiers) {
    const { data: fichiers, error: e } = await bucket.list(d.name, { limit: 1000 });
    if (e) throw e;
    paths.push(...fichiers.map((f) => `${d.name}/${f.name}`));
  }
  if (paths.length) {
    const { error: e } = await bucket.remove(paths);
    if (e) throw e;
  }
}

/** Le bucket répond (lecture d'un seul élément). */
export async function ping(): Promise<void> {
  const { error } = await client().storage.from(CV_BUCKET).list("", { limit: 1 });
  if (error) throw error;
}
