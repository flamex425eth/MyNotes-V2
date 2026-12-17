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

const bookCreateSchema = z.object({
  title: z.string().trim().min(1),
  author: z.string().optional(),
  description: z.string().optional(),
  category_id: z.number().int().positive().nullable().optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
});

const bookUpdateSchema = z.object({
  title: z.string().trim().min(1),
  author: z.string(),
  description: z.string(),
  category_id: z.number().int().positive().nullable().optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
});

const bookSelect = sql`
  SELECT b.id, b.title, b.author, b.description, b.category_id, b.created_at,
         c.name AS category_name,
         COALESCE((
           SELECT json_agg(json_build_object('id', t.id, 'name', t.name, 'slug', t.slug) ORDER BY t.name)
           FROM book_tags bt
           JOIN tags t ON t.id = bt.tag_id
           WHERE bt.book_id = b.id
         ), '[]'::json) AS tags
  FROM books b
  LEFT JOIN categories c ON c.id = b.category_id`;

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
    ${categoryIds ? sql` AND b.category_id = ANY(${categoryIds})` : sql``}
    ${qPattern
      ? sql` AND (b.title ILIKE ${qPattern} OR b.author ILIKE ${qPattern} OR b.description ILIKE ${qPattern})`
      : sql``}
    ${tagSlug
      ? sql` AND EXISTS (
            SELECT 1 FROM book_tags bt
            JOIN tags t ON t.id = bt.tag_id
            WHERE bt.book_id = b.id AND t.slug = ${tagSlug}
          )`
      : sql``}`;

  const items = await sql`
    ${bookSelect}
    ${where}
    ORDER BY b.created_at DESC, b.id DESC
    LIMIT ${limit ?? null} OFFSET ${offset ?? 0}`;
  const [countRow] = await sql<{ total: number }[]>`
    SELECT count(*)::int AS total FROM books b ${where}`;

  return c.json({ items, total: countRow?.total ?? 0 });
});

app.get('/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (id == null) return c.json({ error: 'Invalid id' }, 400);
  const [row] = await sql`${bookSelect} WHERE b.id = ${id}`;
  if (!row) return c.json({ error: 'Book not found' }, 404);
  return c.json(row);
});

app.post('/', async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON body' }, 400);
  }

  const parsed = bookCreateSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: formatZodError(parsed.error) }, 400);
  const { title, author = '', description = '', category_id = null, tags } = parsed.data;

  if (category_id != null && !(await categoryExists(category_id))) {
    return c.json({ error: `Category ${category_id} not found` }, 400);
  }

  const [inserted] = await sql<{ id: number }[]>`
    INSERT INTO books (title, author, description, category_id)
    VALUES (${title}, ${author}, ${description}, ${category_id})
    RETURNING id`;

  if (tags && tags.length) await replaceItemTags('book', inserted.id, tags);

  const [row] = await sql`${bookSelect} WHERE b.id = ${inserted.id}`;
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

  const parsed = bookUpdateSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: formatZodError(parsed.error) }, 400);
  const { title, author, description, category_id, tags } = parsed.data;

  if (category_id != null && !(await categoryExists(category_id))) {
    return c.json({ error: `Category ${category_id} not found` }, 400);
  }

  const [existing] = await sql<{ id: number }[]>`SELECT id FROM books WHERE id = ${id}`;
  if (!existing) return c.json({ error: 'Book not found' }, 404);

  await sql`
    UPDATE books SET
      title = ${title},
      author = ${author},
      description = ${description}
      ${category_id !== undefined ? sql`, category_id = ${category_id ?? null}` : sql``}
    WHERE id = ${id}`;

  if (tags !== undefined) await replaceItemTags('book', id, tags);

  const [row] = await sql`${bookSelect} WHERE b.id = ${id}`;
  return c.json(row);
});

app.delete('/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (id == null) return c.json({ error: 'Invalid id' }, 400);
  const rows = await sql`DELETE FROM books WHERE id = ${id} RETURNING id`;
  if (rows.length === 0) return c.json({ error: 'Book not found' }, 404);
  return c.json({ ok: true });
});

export default app;
