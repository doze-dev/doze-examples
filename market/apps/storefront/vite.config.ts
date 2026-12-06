import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// doze starts the dev server with HOST and PORT (a private port it forwards
// to) and GATEWAY_URL. The browser only ever talks to this origin; /api is
// proxied to the gateway, so the session cookie is first-party.
export default defineConfig({
  plugins: [react()],
  server: {
    host: process.env.HOST ?? "127.0.0.1",
    port: Number(process.env.PORT ?? 5173),
    strictPort: true,
    // Vite answers only hosts it knows; the shop is opened at storefront.market.doze.
    allowedHosts: [".doze"],
    proxy: {
      "/api": { target: process.env.GATEWAY_URL ?? "http://127.0.0.1:8000", xfwd: true },
    },
  },
});
