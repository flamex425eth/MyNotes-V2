import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { sql } from './db';

export async function ensureSchema(): Promise<void> {
  const schemaPath = path.join(import.meta.dir, 'schema.sql');
  const schema = await readFile(schemaPath, 'utf8');
  await sql.unsafe(schema);
}

export async function runSeed(): Promise<void> {
  await sql`
    INSERT INTO categories (name, slug, parent_id)
    VALUES ('Оборудование', 'equipment', NULL)
    ON CONFLICT (slug) DO NOTHING`;

  await sql`
    INSERT INTO categories (name, slug, parent_id)
    SELECT v.name, v.slug, parent.id
    FROM (VALUES
      ('CPU', 'equipment-cpu'),
      ('RAM', 'equipment-ram'),
      ('Motherboard', 'equipment-motherboard'),
      ('GPU', 'equipment-gpu'),
      ('Storage', 'equipment-storage'),
      ('PSU', 'equipment-psu'),
      ('Cooling', 'equipment-cooling')
    ) AS v(name, slug)
    CROSS JOIN (SELECT id FROM categories WHERE slug = 'equipment') AS parent
    ON CONFLICT (slug) DO NOTHING`;

  await sql`
    INSERT INTO settings (key, value)
    VALUES
      ('site_title', 'MyNotes'),
      ('site_description', 'Мои заметки, идеи и знания в одном месте.')
    ON CONFLICT (key) DO NOTHING`;
}

if (import.meta.main) {
  try {
    await ensureSchema();
    await runSeed();
    console.log('Seed complete: categories and settings are up to date.');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  } finally {
    await sql.end({ timeout: 5 }).catch(() => {});
  }
}
