import { Hono } from 'hono';
import { z } from 'zod';
import { sql } from '../db';
import {
  slugify,
  uniqueSlug,
  replaceItemTags,
  resolveCategoryTree,
  categoryExists,
  formatZodError,
  parseIdParam,
  parseIntParam,
} from '../lib';

const app = new Hono();

const noteCreateSchema = z.object({
  title: z.string().trim().min(1),
  content_md: z.string().optional(),
  excerpt: z.string().optional(),
  status: z.enum(['draft', 'published']).optional(),
  category_id: z.number().int().positive().nullable().optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
});

const noteUpdateSchema = noteCreateSchema.partial();

const noteSelect = sql`
  SELECT n.id, n.title, n.slug, n.content_md, n.excerpt, n.status, n.category_id,
         n.created_at, n.updated_at, c.name AS category_name,
         COALESCE((
           SELECT json_agg(json_build_object('id', t.id, 'name', t.name, 'slug', t.slug) ORDER BY t.name)
           FROM note_tags nt
           JOIN tags t ON t.id = nt.tag_id
           WHERE nt.note_id = n.id
         ), '[]'::json) AS tags
  FROM notes n
  LEFT JOIN categories c ON c.id = n.category_id`;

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
    ${categoryIds ? sql` AND n.category_id = ANY(${categoryIds})` : sql``}
    ${qPattern
      ? sql` AND (
            n.title ILIKE ${qPattern}
            OR EXISTS (
              SELECT 1 FROM note_tags nt
              JOIN tags t ON t.id = nt.tag_id
              WHERE nt.note_id = n.id AND t.name ILIKE ${qPattern}
            )
          )`
      : sql``}
    ${tagSlug
      ? sql` AND EXISTS (
            SELECT 1 FROM note_tags nt
            JOIN tags t ON t.id = nt.tag_id
            WHERE nt.note_id = n.id AND t.slug = ${tagSlug}
          )`
      : sql``}`;

  const items = await sql`
    ${noteSelect}
    ${where}
    ORDER BY n.updated_at DESC, n.id DESC
    LIMIT ${limit ?? null} OFFSET ${offset ?? 0}`;
  const [countRow] = await sql<{ total: number }[]>`
    SELECT count(*)::int AS total FROM notes n ${where}`;

  return c.json({ items, total: countRow?.total ?? 0 });
});

app.get('/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (id == null) return c.json({ error: 'Invalid id' }, 400);
  const [row] = await sql`${noteSelect} WHERE n.id = ${id}`;
  if (!row) return c.json({ error: 'Note not found' }, 404);
  return c.json(row);
});

app.post('/', async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const parsed = noteCreateSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: formatZodError(parsed.error) }, 400);
  const {
    title,
    content_md = '',
    excerpt = '',
    status = 'published',
    category_id = null,
    tags,
  } = parsed.data;

  if (category_id != null && !(await categoryExists(category_id))) {
    return c.json({ error: `Category ${category_id} not found` }, 400);
  }

  const slug = await uniqueSlug('notes', slugify(title));
  const [inserted] = await sql<{ id: number }[]>`
    INSERT INTO notes (title, slug, content_md, excerpt, status, category_id)
    VALUES (${title}, ${slug}, ${content_md}, ${excerpt}, ${status}, ${category_id})
    RETURNING id`;

  if (tags && tags.length) await replaceItemTags('note', inserted.id, tags);

  const [created] = await sql`${noteSelect} WHERE n.id = ${inserted.id}`;
  return c.json(created, 201);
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

  const parsed = noteUpdateSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: formatZodError(parsed.error) }, 400);
  const data = parsed.data;

  if (data.category_id != null && !(await categoryExists(data.category_id))) {
    return c.json({ error: `Category ${data.category_id} not found` }, 400);
  }

  const newSlug =
    data.title !== undefined ? await uniqueSlug('notes', slugify(data.title), id) : null;

  const hasFieldUpdates =
    data.title !== undefined ||
    data.content_md !== undefined ||
    data.excerpt !== undefined ||
    data.status !== undefined ||
    data.category_id !== undefined;
  if (!hasFieldUpdates && data.tags === undefined) {
    return c.json({ error: 'Nothing to update' }, 400);
  }

  const [existing] = await sql<{ id: number }[]>`SELECT id FROM notes WHERE id = ${id}`;
  if (!existing) return c.json({ error: 'Note not found' }, 404);

  await sql`
    UPDATE notes SET
      updated_at = now()
      ${data.title !== undefined ? sql`, title = ${data.title}, slug = ${newSlug}` : sql``}
      ${data.content_md !== undefined ? sql`, content_md = ${data.content_md}` : sql``}
      ${data.excerpt !== undefined ? sql`, excerpt = ${data.excerpt}` : sql``}
      ${data.status !== undefined ? sql`, status = ${data.status}` : sql``}
      ${data.category_id !== undefined ? sql`, category_id = ${data.category_id ?? null}` : sql``}
    WHERE id = ${id}`;

  if (data.tags !== undefined) await replaceItemTags('note', id, data.tags);

  const [row] = await sql`${noteSelect} WHERE n.id = ${id}`;
  return c.json(row);
});

app.delete('/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (id == null) return c.json({ error: 'Invalid id' }, 400);
  const rows = await sql`DELETE FROM notes WHERE id = ${id} RETURNING id`;
  if (rows.length === 0) return c.json({ error: 'Note not found' }, 404);
  return c.json({ ok: true });
});

export default app;

