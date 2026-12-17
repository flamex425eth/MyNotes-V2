import path from 'node:path';
import { unlink } from 'node:fs/promises';
import { Hono } from 'hono';
import { sql } from '../db';
import {
  UPLOAD_DIR,
  slugify,
  resolveCategoryTree,
  categoryExists,
  parseIdParam,
  parseIntParam,
} from '../lib';

const app = new Hono();

const fileSelect = sql`
  SELECT f.id, f.name, f.path, f.mime, f.size, f.is_public, f.category_id, f.created_at,
         c.name AS category_name
  FROM files f
  LEFT JOIN categories c ON c.id = f.category_id`;

app.get('/', async (c) => {
  const q = c.req.query('q')?.trim();
  const categoryIds = await resolveCategoryTree(c.req.query('category')?.trim());
  if (categoryIds === null) return c.json({ items: [], total: 0 });
  const limit = parseIntParam(c.req.query('limit'), 500);
  const offset = parseIntParam(c.req.query('offset'));

  const qPattern = q ? `%${q}%` : null;

  const where = sql`
    WHERE true
    ${categoryIds ? sql` AND f.category_id = ANY(${categoryIds})` : sql``}
    ${qPattern ? sql` AND (f.name ILIKE ${qPattern} OR f.mime ILIKE ${qPattern})` : sql``}`;

  const items = await sql`
    ${fileSelect}
    ${where}
    ORDER BY f.created_at DESC, f.id DESC
    LIMIT ${limit ?? null} OFFSET ${offset ?? 0}`;
  const [countRow] = await sql<{ total: number }[]>`
    SELECT count(*)::int AS total FROM files f ${where}`;

  return c.json({ items, total: countRow?.total ?? 0 });
});

app.post('/', async (c) => {
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ error: 'multipart/form-data body with a "file" field is required' }, 400);
  }

  const uploaded = form.get('file');
  if (!(uploaded instanceof File)) {
    return c.json({ error: 'Field "file" is required' }, 400);
  }

  const categoryRaw = form.get('category_id');
  let categoryId: number | null = null;
  if (categoryRaw != null && String(categoryRaw).trim() !== '') {
    const parsedCategory = Number(String(categoryRaw).trim());
    if (!Number.isInteger(parsedCategory) || parsedCategory <= 0) {
      return c.json({ error: 'category_id must be a positive integer' }, 400);
    }
    if (!(await categoryExists(parsedCategory))) {
      return c.json({ error: `Category ${parsedCategory} not found` }, 400);
    }
    categoryId = parsedCategory;
  }

  const isPublicRaw = form.get('is_public');
  const isPublic = !(
    typeof isPublicRaw === 'string' &&
    ['false', '0', 'no', 'off'].includes(isPublicRaw.trim().toLowerCase())
  );

  const ext = path.extname(uploaded.name).toLowerCase();
  const stem = slugify(path.basename(uploaded.name, path.extname(uploaded.name)) || 'file');
  let fileName = `${Date.now()}-${stem}${ext}`;
  let attempt = 2;
  while (await Bun.file(path.join(UPLOAD_DIR, fileName)).exists()) {
    fileName = `${Date.now()}-${stem}-${attempt}${ext}`;
    attempt += 1;
  }

  await Bun.write(path.join(UPLOAD_DIR, fileName), uploaded);

  const [row] = await sql<{ id: number; name: string; path: string; mime: string | null; size: number }[]>`
    INSERT INTO files (name, path, mime, size, is_public, category_id)
    VALUES (${uploaded.name}, ${'/uploads/' + fileName}, ${uploaded.type || null}, ${uploaded.size}, ${isPublic}, ${categoryId})
    RETURNING id, name, path, mime, size`;

  return c.json(row, 201);
});

app.delete('/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (id == null) return c.json({ error: 'Invalid id' }, 400);

  const [row] = await sql<{ path: string }[]>`SELECT path FROM files WHERE id = ${id}`;
  if (!row) return c.json({ error: 'File not found' }, 404);

  await sql`DELETE FROM files WHERE id = ${id}`;
  await unlink(path.join(UPLOAD_DIR, path.basename(row.path))).catch(() => {});

  return c.json({ ok: true });
});

export default app;
