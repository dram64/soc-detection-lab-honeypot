import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The page is fully static: its data is src/data/run.json, built from the
// archived run by elastic/soc_elastic/export_dashboard.py.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: false },
  build: { outDir: 'dist', sourcemap: false, target: 'es2022' },
});
