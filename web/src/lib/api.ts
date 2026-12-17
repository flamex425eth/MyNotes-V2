export interface Tag {
  id: number;
  name: string;
  slug: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
}

export interface Note {
  id: number;
  title: string;
  slug: string;
  content_md: string;
  excerpt: string;
  status: string;
  category_id: number | null;
  category_name?: string | null;
  created_at: string;
  updated_at: string;
  tags: Tag[];
}

export interface FileItem {
  id: number;
  name: string;
  path: string;
  mime: string | null;
  size: number | null;
  is_public: boolean;
  category_id: number | null;
  category_name?: string | null;
  created_at: string;
}

export interface LinkItem {
  id: number;
  title: string;
  url: string;
  description: string;
  category_id: number | null;
  category_name?: string | null;
  created_at: string;
  tags: Tag[];
}

export interface BookItem {
  id: number;
  title: string;
  author: string;
  description: string;
  category_id: number | null;
  category_name?: string | null;
  created_at: string;
  tags: Tag[];
}

export interface ListResponse<T> {
  items: T[];
  total: number;
}

export type QueryParams = Record<string, string | number | undefined | null>;

export interface NoteInput {
  title: string;
  content_md?: string;
  excerpt?: string;
  status?: string;
  category_id?: number | null;
  tags?: string[];
}

export interface LinkInput {
  title: string;
  url: string;
  description?: string;
  category_id?: number | null;
  tags?: string[];
}

export interface BookInput {
  title: string;
  author?: string;
  description?: string;
  category_id?: number | null;
  tags?: string[];
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, options);
  if (!res.ok) {
    let message = `Ошибка запроса (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data && typeof data.error === 'string') message = data.error;
    } catch {
      // тело не JSON — оставляем сообщение по умолчанию
    }
    throw new ApiError(message, res.status);
  }
  return (await res.json()) as T;
}

function json<T>(method: string, path: string, data?: unknown): Promise<T> {
  return request<T>(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
}

function query(params: QueryParams = {}): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  // settings
  getSettings: () => request<Record<string, string>>('/api/settings'),
  updateSettings: (data: Record<string, string>) =>
    json<Record<string, string>>('PUT', '/api/settings', data),

  // categories
  listCategories: () => request<ListResponse<Category>>('/api/categories'),
  createCategory: (data: { name: string; parent_id?: number | null }) =>
    json<Category>('POST', '/api/categories', data),
  updateCategory: (id: number, data: { name: string; parent_id?: number | null }) =>
    json<Category>('PUT', `/api/categories/${id}`, data),
  deleteCategory: (id: number) => json<{ ok: boolean }>('DELETE', `/api/categories/${id}`),

  // notes
  listNotes: (params?: QueryParams) => request<ListResponse<Note>>(`/api/notes${query(params)}`),
  getNote: (id: number) => request<Note>(`/api/notes/${id}`),
  createNote: (data: NoteInput) => json<Note>('POST', '/api/notes', data),
  updateNote: (id: number, data: NoteInput) => json<Note>('PUT', `/api/notes/${id}`, data),
  deleteNote: (id: number) => json<{ ok: boolean }>('DELETE', `/api/notes/${id}`),

  // files
  listFiles: (params?: QueryParams) => request<ListResponse<FileItem>>(`/api/files${query(params)}`),
  uploadFile: (form: FormData) =>
    request<{ id: number; name: string; path: string; mime: string | null; size: number }>('/api/files', {
      method: 'POST',
      body: form,
    }),
  deleteFile: (id: number) => json<{ ok: boolean }>('DELETE', `/api/files/${id}`),

  // links
  listLinks: (params?: QueryParams) => request<ListResponse<LinkItem>>(`/api/links${query(params)}`),
  createLink: (data: LinkInput) => json<LinkItem>('POST', '/api/links', data),
  updateLink: (id: number, data: LinkInput) => json<LinkItem>('PUT', `/api/links/${id}`, data),
  deleteLink: (id: number) => json<{ ok: boolean }>('DELETE', `/api/links/${id}`),

  // books
  listBooks: (params?: QueryParams) => request<ListResponse<BookItem>>(`/api/books${query(params)}`),
  createBook: (data: BookInput) => json<BookItem>('POST', '/api/books', data),
  updateBook: (id: number, data: BookInput) => json<BookItem>('PUT', `/api/books/${id}`, data),
  deleteBook: (id: number) => json<{ ok: boolean }>('DELETE', `/api/books/${id}`),
};

/** Теги → строка через запятую (для input в форме) */
export function tagsToInput(tags: Tag[] | undefined | null): string {
  return (tags ?? []).map((tag) => tag.name).join(', ');
}

/** Строка через запятую → массив имён тегов (для API) */
export function inputToTags(value: string): string[] {
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}
