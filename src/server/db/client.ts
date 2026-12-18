import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

// prepare:false : requis pour le pooler Supabase (mode transaction, port 6543).
// connect_timeout : une base injoignable échoue en 10 s au lieu de bloquer la fonction jusqu'aux 60 s de Vercel.
// idle_timeout : libère la connexion d'une instance serverless gelée (sinon elle épuise le pooler).
const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1, connect_timeout: 10, idle_timeout: 20, onnotice: () => {} });
export const db = drizzle(sql);
