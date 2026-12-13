import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Em dev, /api é encaminhado ao FastAPI: sem CORS e sem URL fixa no código.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": process.env.VITE_API_PROXY ?? "http://localhost:8000" },
  },
});
