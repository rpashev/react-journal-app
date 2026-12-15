import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { normalizeApiBaseUrl } from "./src/services/api-base-url.ts";

export default defineConfig(({ isPreview, mode }) => {
  if (!isPreview) {
    const { VITE_API_BASE_URL } = loadEnv(mode, process.cwd(), "VITE_");
    normalizeApiBaseUrl(VITE_API_BASE_URL);
  }

  return {
    plugins: [react()],
    server: { port: 3000, strictPort: true },
  };
});
