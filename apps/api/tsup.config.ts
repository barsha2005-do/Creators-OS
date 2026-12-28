import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/server.ts", "src/db/migrate.ts"],
  format: "esm",
  target: "node22",
  clean: true,
  // The shared package ships TypeScript source, so it has to be bundled.
  noExternal: ["@postroom/shared"],
});
