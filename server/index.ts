import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { sql } from './db';
import { UPLOAD_DIR } from './lib';
import { ensureSchema, runSeed } from './seed';
import settingsRoutes from './routes/settings';
import categoriesRoutes from './routes/categories';
import notesRoutes from './routes/notes';
import filesRoutes from './routes/files';
import linksRoutes from './routes/links';
import booksRoutes from './routes/books';

const app = new Hono();

app.use(
  '*',
  cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type'],
  }),
);

app.onError((err, c) => {
  console.error('[api:error]', err);
  const message = err instanceof Error ? err.message : 'Internal Server Error';
  return c.json({ error: message }, 500);
});

app.notFound((c) => c.json({ error: 'Not Found' }, 404));

app.route('/api/settings', settingsRoutes);
app.route('/api/categories', categoriesRoutes);
app.route('/api/notes', notesRoutes);
app.route('/api/files', filesRoutes);
app.route('/api/links', linksRoutes);
app.route('/api/books', booksRoutes);

app.get('/uploads/*', async (c) => {
  const raw = c.req.path.replace(/^\/uploads\/?/, '');
  let relative: string;
  try {
    relative = decodeURIComponent(raw);
  } catch {
    return c.json({ error: 'Not Found' }, 404);
  }
  if (!relative) return c.json({ error: 'Not Found' }, 404);

  const resolved = path.resolve(UPLOAD_DIR, relative);
  if (resolved !== UPLOAD_DIR && !resolved.startsWith(UPLOAD_DIR + path.sep)) {
    return c.json({ error: 'Not Found' }, 404);
  }

  const file = Bun.file(resolved);
  if (!(await file.exists())) return c.json({ error: 'Not Found' }, 404);
  return new Response(file, {
    headers: { 'content-type': file.type || 'application/octet-stream' },
  });
});

async function main() {
  await ensureSchema();
  await runSeed();
  await mkdir(UPLOAD_DIR, { recursive: true });

  const port = Number(process.env.PORT || 3001);
  Bun.serve({ port, fetch: app.fetch });
  console.log(`MyNotes V2 API listening on http://localhost:${port}`);
}

async function shutdown() {
  try {
    await sql.end({ timeout: 2 });
  } catch {
    // ignore
  }
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

main().catch((err) => {
  console.error('Failed to start MyNotes server:', err);
  process.exit(1);
});
