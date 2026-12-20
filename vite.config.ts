import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// For local work with `netlify dev`, API calls to /_api are served by netlify/functions/api.ts.
export default defineConfig({
  plugins: [react()],
  build: { outDir: "dist" },
});
