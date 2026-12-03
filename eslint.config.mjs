import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Assembled deploy bundle: hundreds of MB of built output and
    // node_modules. Linting it exhausts V8's heap.
    "deploy/**",
    // Alat lokal yang di-ignore git; bukan bagian situs, jadi temuannya tidak relevan di sini.
    ".web-uplift/**",
  ]),
]);

export default eslintConfig;
