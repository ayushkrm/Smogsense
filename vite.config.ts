import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { advise } from './src/lib/gemini';

/** Serves /api/advise during `npm run dev` so the Gemini key stays server-side locally too. */
function devApi(env: Record<string, string>): Plugin {
  return {
    name: 'dev-api',
    configureServer(server) {
      server.middlewares.use('/api/advise', (req, res) => {
        let raw = '';
        req.on('data', (c) => { raw += c; if (raw.length > 20_000) req.destroy(); });
        req.on('end', async () => {
          let body: unknown = null;
          try { body = JSON.parse(raw); } catch { /* handled by advise */ }
          const out = await advise(body, { apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL });
          res.statusCode = out.status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(out.body));
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), devApi(loadEnv(mode, process.cwd(), ''))],
}));
