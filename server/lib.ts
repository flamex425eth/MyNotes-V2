import type { ZodError } from 'zod';
import path from 'node:path';
import { sql } from './db';

export const UPLOAD_DIR = path.join(process.cwd(), 'uploads');

const TRANSLIT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
  и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

export function slugify(input: string): string {
  const lowered = String(input ?? '').toLowerCase().trim();
  let out = '';
  for (const char of lowered) {
    if (Object.prototype.hasOwnProperty.call(TRANSLIT, char)) {
      out += TRANSLIT[char];
    } else if (/[a-z0-9]/.test(char)) {
      out += char;
    } else if (/[\s_-]/.test(char)) {
      out += '-';
    }
  }
  return out.replace(/-+/g, '-').replace(/^-+|-+$/g, '') || 'item';
}

export type SlugTable = 'categories' | 'notes';

export async function uniqueSlug(
  table: SlugTable,
  base: string,
  excludeId?: number,
): Promise<string> {
  const like = `${base}-%`;
  const rows =
    table === 'categories'
      ? await sql<{ id: number; slug: string }[]>`
        SELECT id, slug FROM categories
        WHERE slug = ${base} OR slug LIKE ${like}`
      : await sql<{ id: number; slug: string }[]>`
        SELECT id, slug FROM notes
        WHERE slug = ${base} OR slug LIKE ${like}`;
  const taken = new Set(
    rows.filter((row) => excludeId == null || row.id !== excludeId).map((row) => row.slug),
  );
  if (!taken.has(base)) return base;
  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

export type TagKind = 'note' | 'link' | 'book';

export async function replaceItemTags(
  kind: TagKind,
  itemId: number,
  tagNames: string[],
): Promise<void> {
  const names = [...new Set(tagNames.map((name) => String(name).trim()).filter(Boolean))];

  if (kind === 'note') await sql`DELETE FROM note_tags WHERE note_id = ${itemId}`;
  else if (kind === 'link') await sql`DELETE FROM link_tags WHERE link_id = ${itemId}`;
  else await sql`DELETE FROM book_tags WHERE book_id = ${itemId}`;

  for (const name of names) {
    const [tag] = await sql<{ id: number }[]>`
      INSERT INTO tags (name, slug) VALUES (${name}, ${slugify(name)})
      ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
      RETURNING id`;
    const tagId = tag.id;
    if (kind === 'note') {
      await sql`INSERT INTO note_tags (note_id, tag_id) VALUES (${itemId}, ${tagId}) ON CONFLICT DO NOTHING`;
    } else if (kind === 'link') {
      await sql`INSERT INTO link_tags (link_id, tag_id) VALUES (${itemId}, ${tagId}) ON CONFLICT DO NOTHING`;
    } else {
      await sql`INSERT INTO book_tags (book_id, tag_id) VALUES (${itemId}, ${tagId}) ON CONFLICT DO NOTHING`;
    }
  }
}

/**
 * Resolves the `category` query param to the list of category ids including all descendants.
 * - `undefined` (empty param)   -> no filter
 * - `null` (category not found) -> caller should return an empty list
 * - otherwise                   -> array of category ids (root + children, any depth)
 */
export async function resolveCategoryTree(
  param: string | undefined,
): Promise<number[] | null | undefined> {
  if (param == null || param.trim() === '') return undefined;
  const value = param.trim();
  const asNumber = Number(value);
  const [root] =
    Number.isInteger(asNumber) && asNumber > 0
      ? await sql<{ id: number }[]>`SELECT id FROM categories WHERE id = ${asNumber}`
      : await sql<{ id: number }[]>`SELECT id FROM categories WHERE slug = ${value}`;
  if (!root) return null;
  const rows = await sql<{ id: number }[]>`
    WITH RECURSIVE tree AS (
      SELECT id FROM categories WHERE id = ${root.id}
      UNION ALL
      SELECT cat.id FROM categories cat JOIN tree ON cat.parent_id = tree.id
    )
    SELECT id FROM tree`;
  return rows.map((row) => row.id);
}

export async function categoryExists(id: number): Promise<boolean> {
  const [row] = await sql`SELECT 1 AS one FROM categories WHERE id = ${id}`;
  return row != null;
}

export function parseIdParam(raw: string | undefined): number | null {
  if (raw == null) return null;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function parseIntParam(raw: string | undefined, max = Number.MAX_SAFE_INTEGER): number | undefined {
  if (raw == null || raw.trim() === '') return undefined;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) return undefined;
  return Math.min(value, max);
}

export function formatZodError(error: ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('; ');
}
