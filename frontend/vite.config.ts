import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
export default defineConfig({
  plugins: [react()],
  server: { host: true, port: 5173 },
  preview: {
    host: true,
    port: Number(process.env.PORT) || 4173,
    // Exact host for the existing Render preview; never allow every hostname.
    allowedHosts: ['dineflow-3lmy.onrender.com'],
  },
});
