import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  { ignores: ["build/**", "dist/**", "coverage/**"] },
  js.configs.recommended,
  tseslint.configs.base,
  tseslint.configs.eslintRecommended,
  {
    files: ["src/**/*.{js,ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks },
    rules: {
      "no-unused-vars": "off",
      "prefer-const": "off",
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: { "@typescript-eslint/no-redeclare": "warn" },
  },
  {
    files: ["*.mjs", "*.mts"],
    languageOptions: { globals: globals.node },
  },
);
