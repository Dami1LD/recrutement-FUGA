import { viderBucket } from "../src/server/integrations/storage";
import { seed, viderBase } from "../src/server/db/seed";

await viderBase();
await viderBucket();
await seed();
console.log("seed ok");
process.exit(0);
