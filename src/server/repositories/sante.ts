import { sql } from "drizzle-orm";
import { db } from "../db/client";

/** SELECT 1 : la base répond. */
export async function pingBase(): Promise<void> {
  await db.execute(sql`SELECT 1`);
}
