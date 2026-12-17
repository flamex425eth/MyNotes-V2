import { Hono } from 'hono';
import { z } from 'zod';
import { sql } from '../db';
import {
  slugify,
  uniqueSlug,
  categoryExists,
  formatZodError,
  parseIdParam,
} from '../lib';

const app = new Hono();

const categoryCreateSchema = z.object({
  name: z.string().trim().min(1),
  parent_id: z.number().int().positive().nullable().optional(),
});

const categoryUpdateSchema = z.object({
  name: z.string().trim().min(1),
  parent_id: z.number().int().positive().nullable().optional(),
});

async function createsCycle(categoryId: number, newParentId: number): Promise<boolean> {
  let cursor: number | null = newParentId;
  const visited = new Set<number>();
  while (cursor != null) {
    if (cursor === categoryId) return true;
    if (visited.has(cursor)) return false;
    visited.add(cursor);
    const rows: { parent_id: number | null }[] = await sql`
      SELECT parent_id FROM categories WHERE id = ${cursor}`;
    const row = rows[0];
    if (!row) return false;
    cursor = row.parent_id;
  }
  return false;
}

app.get('/', async (c) => {
  const items = await sql<{ id: number; name: string; slug: string; parent_id: number | null }[]>`
    SELECT id, name, slug, parent_id FROM categories ORDER BY name ASC`;
  return c.json({ items, total: items.length });
});

app.post('/', async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const parsed = categoryCreateSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: formatZodError(parsed.error) }, 400);
  const { name, parent_id = null } = parsed.data;

  if (parent_id != null && !(await categoryExists(parent_id))) {
    return c.json({ error: `Category ${parent_id} not found` }, 400);
  }

  const slug = await uniqueSlug('categories', slugify(name));
  const [row] = await sql<{ id: number; name: string; slug: string; parent_id: number | null }[]>`
    INSERT INTO categories (name, slug, parent_id)
    VALUES (${name}, ${slug}, ${parent_id})
    RETURNING id, name, slug, parent_id`;
  return c.json(row, 201);
});

app.put('/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (id == null) return c.json({ error: 'Invalid id' }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const parsed = categoryUpdateSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: formatZodError(parsed.error) }, 400);
  const { name, parent_id } = parsed.data;

  if (parent_id != null) {
    if (parent_id === id) return c.json({ error: 'Category cannot be its own parent' }, 400);
    if (!(await categoryExists(parent_id))) {
      return c.json({ error: `Category ${parent_id} not found` }, 400);
    }
    if (await createsCycle(id, parent_id)) {
      return c.json({ error: 'Parent change would create a cycle' }, 400);
    }
  }

  const [updated] = await sql<{ id: number; name: string; slug: string; parent_id: number | null }[]>`
    UPDATE categories SET
      name = ${name},
      slug = ${await uniqueSlug('categories', slugify(name), id)}
      ${parent_id !== undefined ? sql`, parent_id = ${parent_id ?? null}` : sql``}
    WHERE id = ${id}
    RETURNING id, name, slug, parent_id`;
  if (!updated) return c.json({ error: 'Category not found' }, 404);
  return c.json(updated);
});

app.delete('/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (id == null) return c.json({ error: 'Invalid id' }, 400);

  const [existing] = await sql<{ id: number }[]>`SELECT id FROM categories WHERE id = ${id}`;
  if (!existing) return c.json({ error: 'Category not found' }, 404);

  await sql`UPDATE notes SET category_id = NULL WHERE category_id = ${id}`;
  await sql`UPDATE files SET category_id = NULL WHERE category_id = ${id}`;
  await sql`UPDATE links SET category_id = NULL WHERE category_id = ${id}`;
  await sql`UPDATE books SET category_id = NULL WHERE category_id = ${id}`;
  await sql`DELETE FROM categories WHERE id = ${id}`;

  return c.json({ ok: true });
});

export default app;
