import { reinitialiser } from "../src/server/services/demo";

reinitialiser().then(
  () => {
    console.log("seed ok");
    process.exit(0);
  },
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
