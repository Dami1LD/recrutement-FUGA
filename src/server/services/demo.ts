import { seed, viderBase } from "../db/seed";
import { viderBucket } from "../integrations/storage";

/** Remet la démo à zéro : base vidée, bucket vidé, seed rechargé. */
export async function reinitialiser(): Promise<void> {
  await viderBase();
  await viderBucket();
  await seed();
}
