import { createRequire } from "node:module";

// Pi reloads TS extensions in the same process. A previous native CommonJS
// module graph can otherwise reject records written by the current CLI.
const require = createRequire(import.meta.url);
for (const name of ["store", "proposals", "proposal-migration", "lifecycle", "files", "model", "record"]) {
	delete require.cache[require.resolve(`../../bin/tasks/${name}.js`)];
}
export const { store } = require("../../bin/tasks/store.js");
export const { verifyReview } = require("../../bin/tasks/lifecycle.js");
