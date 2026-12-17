import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

// prepare:false : requis pour le pooler Supabase (mode transaction).
const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, onnotice: () => {} });
export const db = drizzle(sql);
