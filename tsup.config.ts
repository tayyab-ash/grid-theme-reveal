import { defineConfig } from "tsup";

export default defineConfig({
  entry: { index: "src/index.ts", react: "src/react.ts" },
  format: ["esm", "cjs"],
  // Type definitions are emitted by tsc (see the build script and tsconfig.build.json).
  dts: false,
  clean: true,
  sourcemap: true,
  target: "es2022",
  external: ["react"],
});
