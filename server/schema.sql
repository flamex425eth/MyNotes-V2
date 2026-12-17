CREATE TABLE IF NOT EXISTS categories (
  id        serial PRIMARY KEY,
  name      text NOT NULL,
  slug      text UNIQUE NOT NULL,
  parent_id int REFERENCES categories(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS notes (
  id          serial PRIMARY KEY,
  title       text NOT NULL,
  slug        text UNIQUE NOT NULL,
  content_md  text DEFAULT '',
  excerpt     text DEFAULT '',
  status      text DEFAULT 'published',
  category_id int REFERENCES categories(id) ON DELETE SET NULL,
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tags (
  id   serial PRIMARY KEY,
  name text NOT NULL,
  slug text UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS note_tags (
  note_id int REFERENCES notes(id) ON DELETE CASCADE,
  tag_id  int REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (note_id, tag_id)
);

CREATE TABLE IF NOT EXISTS files (
  id          serial PRIMARY KEY,
  name        text NOT NULL,
  path        text NOT NULL,
  mime        text,
  size        int,
  is_public   boolean DEFAULT true,
  category_id int REFERENCES categories(id) ON DELETE SET NULL,
  created_at  timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS note_files (
  note_id int REFERENCES notes(id) ON DELETE CASCADE,
  file_id int REFERENCES files(id) ON DELETE CASCADE,
  PRIMARY KEY (note_id, file_id)
);

CREATE TABLE IF NOT EXISTS links (
  id          serial PRIMARY KEY,
  title       text NOT NULL,
  url         text NOT NULL,
  description text DEFAULT '',
  category_id int REFERENCES categories(id) ON DELETE SET NULL,
  created_at  timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS link_tags (
  link_id int REFERENCES links(id) ON DELETE CASCADE,
  tag_id  int REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (link_id, tag_id)
);

CREATE TABLE IF NOT EXISTS books (
  id          serial PRIMARY KEY,
  title       text NOT NULL,
  author      text DEFAULT '',
  description text DEFAULT '',
  category_id int REFERENCES categories(id) ON DELETE SET NULL,
  created_at  timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS book_tags (
  book_id int REFERENCES books(id) ON DELETE CASCADE,
  tag_id  int REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (book_id, tag_id)
);

CREATE TABLE IF NOT EXISTS settings (
  key   text PRIMARY KEY,
  value text NOT NULL
);
