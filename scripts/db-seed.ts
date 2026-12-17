import { viderBucket } from "../src/server/integrations/storage";
import { seed, viderBase } from "../src/server/db/seed";

async function main() {
  await viderBase();
  await viderBucket();
  await seed();
  console.log("seed ok");
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
