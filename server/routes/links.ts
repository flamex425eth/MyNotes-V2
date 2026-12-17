import { Hono } from 'hono';
import { z } from 'zod';
import { sql } from '../db';
import {
  replaceItemTags,
  resolveCategoryTree,
  categoryExists,
  formatZodError,
  parseIdParam,
  parseIntParam,
} from '../lib';

const app = new Hono();

const linkCreateSchema = z.object({
  title: z.string().trim().min(1),
  url: z.string().trim().min(1),
  description: z.string().optional(),
  category_id: z.number().int().positive().nullable().optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
});

const linkUpdateSchema = z.object({
  title: z.string().trim().min(1),
  url: z.string().trim().min(1),
  description: z.string(),
  category_id: z.number().int().positive().nullable().optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
});

const linkSelect = sql`
  SELECT l.id, l.title, l.url, l.description, l.category_id, l.created_at,
         c.name AS category_name,
         COALESCE((
           SELECT json_agg(json_build_object('id', t.id, 'name', t.name, 'slug', t.slug) ORDER BY t.name)
           FROM link_tags lt
           JOIN tags t ON t.id = lt.tag_id
           WHERE lt.link_id = l.id
         ), '[]'::json) AS tags
  FROM links l
  LEFT JOIN categories c ON c.id = l.category_id`;

app.get('/', async (c) => {
  const q = c.req.query('q')?.trim();
  const tagSlug = c.req.query('tag')?.trim();
  const categoryIds = await resolveCategoryTree(c.req.query('category')?.trim());
  if (categoryIds === null) return c.json({ items: [], total: 0 });
  const limit = parseIntParam(c.req.query('limit'), 500);
  const offset = parseIntParam(c.req.query('offset'));

  const qPattern = q ? `%${q}%` : null;

  const where = sql`
    WHERE true
    ${categoryIds ? sql` AND l.category_id = ANY(${categoryIds})` : sql``}
    ${qPattern
      ? sql` AND (l.title ILIKE ${qPattern} OR l.url ILIKE ${qPattern} OR l.description ILIKE ${qPattern})`
      : sql``}
    ${tagSlug
      ? sql` AND EXISTS (
            SELECT 1 FROM link_tags lt
            JOIN tags t ON t.id = lt.tag_id
            WHERE lt.link_id = l.id AND t.slug = ${tagSlug}
          )`
      : sql``}`;

  const items = await sql`
    ${linkSelect}
    ${where}
    ORDER BY l.created_at DESC, l.id DESC
    LIMIT ${limit ?? null} OFFSET ${offset ?? 0}`;
  const [countRow] = await sql<{ total: number }[]>`
    SELECT count(*)::int AS total FROM links l ${where}`;

  return c.json({ items, total: countRow?.total ?? 0 });
});

app.get('/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (id == null) return c.json({ error: 'Invalid id' }, 400);
  const [row] = await sql`${linkSelect} WHERE l.id = ${id}`;
  if (!row) return c.json({ error: 'Link not found' }, 404);
  return c.json(row);
});

app.post('/', async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const parsed = linkCreateSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: formatZodError(parsed.error) }, 400);
  const { title, url, description = '', category_id = null, tags } = parsed.data;

  if (category_id != null && !(await categoryExists(category_id))) {
    return c.json({ error: `Category ${category_id} not found` }, 400);
  }

  const [inserted] = await sql<{ id: number }[]>`
    INSERT INTO links (title, url, description, category_id)
    VALUES (${title}, ${url}, ${description}, ${category_id})
    RETURNING id`;

  if (tags && tags.length) await replaceItemTags('link', inserted.id, tags);

  const [row] = await sql`${linkSelect} WHERE l.id = ${inserted.id}`;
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

  const parsed = linkUpdateSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: formatZodError(parsed.error) }, 400);
  const { title, url, description, category_id, tags } = parsed.data;

  if (category_id != null && !(await categoryExists(category_id))) {
    return c.json({ error: `Category ${category_id} not found` }, 400);
  }

  const [existing] = await sql<{ id: number }[]>`SELECT id FROM links WHERE id = ${id}`;
  if (!existing) return c.json({ error: 'Link not found' }, 404);

  await sql`
    UPDATE links SET
      title = ${title},
      url = ${url},
      description = ${description}
      ${category_id !== undefined ? sql`, category_id = ${category_id ?? null}` : sql``}
    WHERE id = ${id}`;

  if (tags !== undefined) await replaceItemTags('link', id, tags);

  const [row] = await sql`${linkSelect} WHERE l.id = ${id}`;
  return c.json(row);
});

app.delete('/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (id == null) return c.json({ error: 'Invalid id' }, 400);
  const rows = await sql`DELETE FROM links WHERE id = ${id} RETURNING id`;
  if (rows.length === 0) return c.json({ error: 'Link not found' }, 404);
  return c.json({ ok: true });
});

export default app;
