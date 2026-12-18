import { db } from "./client";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Ce dont un repository a besoin : la base elle-même ou une transaction en cours. */
export type Executeur = Pick<Tx, "select" | "insert" | "update" | "delete" | "execute">;

/** Exécute `travail` dans une transaction (annulée si elle lève). Les services n'ouvrent pas de transaction eux-mêmes. */
export function avecTransaction<T>(travail: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(travail);
}
