import { Hono } from 'hono';
import { z } from 'zod';
import { sql } from '../db';
import { formatZodError } from '../lib';

const app = new Hono();

const settingsSchema = z.record(z.string().min(1), z.unknown());

async function readAllSettings(): Promise<Record<string, string>> {
  const rows = await sql<{ key: string; value: string }[]>`
    SELECT key, value FROM settings ORDER BY key`;
  const result: Record<string, string> = {};
  for (const row of rows) result[row.key] = row.value;
  return result;
}

app.get('/', async (c) => {
  return c.json(await readAllSettings());
});

app.put('/', async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: formatZodError(parsed.error) }, 400);

  for (const [key, value] of Object.entries(parsed.data)) {
    const stored = typeof value === 'string' ? value : JSON.stringify(value);
    await sql`
      INSERT INTO settings (key, value) VALUES (${key}, ${stored})
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
  }

  return c.json(await readAllSettings());
});

export default app;
