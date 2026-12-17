import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar, Plus } from 'lucide-react';
import SidebarTree from '../components/SidebarTree';
import SearchBar from '../components/SearchBar';
import TagList from '../components/TagList';
import Modal, { ConfirmModal, ModalFooter } from '../components/Modal';
import { api, inputToTags, tagsToInput, type Note, type Tag } from '../lib/api';
import { useCategories, categoryDepth } from '../lib/hooks';
import { formatDate, inputClass, labelClass } from '../lib/utils';

export default function NotesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get('category');
  const q = searchParams.get('q') ?? '';
  const tag = searchParams.get('tag');

  const [notes, setNotes] = useState<Note[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState<Note | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listNotes({
        category: category ?? undefined,
        q: q || undefined,
        tag: tag ?? undefined,
      });
      setNotes(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки');
    } finally {
      setLoading(false);
    }
  }, [category, q, tag]);

  useEffect(() => {
    void load();
  }, [load]);

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (value === null || value === '') next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  const availableTags = useMemo(() => {
    const map = new Map<string, Tag>();
    notes.forEach((note) => note.tags.forEach((item) => map.set(item.slug, item)));
    return [...map.values()];
  }, [notes]);

  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-7xl gap-6 px-4 py-6">
      <aside className="w-64 shrink-0">
        <SidebarTree activeSlug={category} onSelect={(slug) => setParam('category', slug)} onChanged={load} />
      </aside>

      <main className="min-w-0 flex-1">
        <div className="mb-6 space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <SearchBar
                value={q}
                onChange={(value) => setParam('q', value)}
                placeholder="Поиск по заметкам и тегам..."
              />
            </div>
            <button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm text-white transition-all duration-200 hover:bg-slate-700"
            >
              <Plus size={16} />
              Заметка
            </button>
          </div>
          {availableTags.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Теги:</span>
              <TagList
                tags={availableTags}
                activeTag={tag}
                onTagClick={(slug) => setParam('tag', tag === slug ? null : slug)}
              />
            </div>
          )}
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-24 animate-pulse rounded-xl border border-slate-200 bg-slate-50" />
            ))}
          </div>
        ) : notes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-16 text-center text-slate-400">
            <p>Пока ничего нет</p>
            <p className="mt-1 text-sm">Создайте первую заметку или измените фильтры</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notes.map((note) => (
              <article
                key={note.id}
                className="group rounded-xl border border-slate-200 bg-white p-4 transition-all duration-200 hover:border-slate-300 hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-medium text-slate-800">{note.title}</h3>
                    <div className="mt-1">
                      <TagList tags={note.tags} />
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    <button
                      onClick={() => {
                        setEditing(note);
                        setFormOpen(true);
                      }}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600 transition-all duration-200 hover:border-slate-300 hover:text-slate-900"
                    >
                      Редактировать
                    </button>
                    <button
                      onClick={() => setDeleting(note)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600 transition-all duration-200 hover:border-red-200 hover:text-red-500"
                    >
                      Удалить
                    </button>
                  </div>
                </div>
                {note.excerpt && <p className="mt-2 line-clamp-2 text-sm text-slate-500">{note.excerpt}</p>}
                <div className="mt-3 flex items-center gap-3 text-xs text-slate-400">
                  <span className="flex items-center gap-1">
                    <Calendar size={12} />
                    {formatDate(note.updated_at)}
                  </span>
                  {note.category_name && <span>{note.category_name}</span>}
                  {note.status === 'draft' && (
                    <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-600">черновик</span>
                  )}
                </div>
              </article>
            ))}
            <p className="pt-1 text-xs text-slate-400">Всего: {total}</p>
          </div>
        )}
      </main>

      <NoteForm
        key={editing?.id ?? 'new'}
        open={formOpen}
        note={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          void load();
        }}
      />

      <ConfirmModal
        open={deleting !== null}
        title="Удалить заметку?"
        message={deleting ? `Заметка «${deleting.title}» будет удалена безвозвратно.` : ''}
        onConfirm={() => {
          if (deleting) {
            void api
              .deleteNote(deleting.id)
              .then(() => load())
              .catch(() => load());
          }
          setDeleting(null);
        }}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}

function NoteForm({
  open,
  note,
  onClose,
  onSaved,
}: {
  open: boolean;
  note: Note | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const categories = useCategories();
  const [title, setTitle] = useState('');
  const [contentMd, setContentMd] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [status, setStatus] = useState('published');
  const [categoryId, setCategoryId] = useState('');
  const [tags, setTags] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(note?.title ?? '');
    setContentMd(note?.content_md ?? '');
    setExcerpt(note?.excerpt ?? '');
    setStatus(note?.status ?? 'published');
    setCategoryId(note?.category_id != null ? String(note.category_id) : '');
    setTags(tagsToInput(note?.tags));
    setError(null);
  }, [open, note]);

  const submit = async () => {
    if (!title.trim()) return;
    setBusy(true);
    setError(null);
    const data = {
      title: title.trim(),
      content_md: contentMd,
      excerpt: excerpt.trim(),
      status,
      category_id: categoryId ? Number(categoryId) : null,
      tags: inputToTags(tags),
    };
    try {
      if (note) await api.updateNote(note.id, data);
      else await api.createNote(data);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка сохранения');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title={note ? 'Редактировать заметку' : 'Новая заметка'}
      onClose={onClose}
      maxWidth="max-w-2xl"
      footer={<ModalFooter onCancel={onClose} onSave={submit} busy={busy} disabled={!title.trim()} saveLabel={note ? 'Сохранить' : 'Создать'} />}
    >
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void submit();
        }}
        className="space-y-3"
      >
        <div>
          <label className={labelClass}>Заголовок</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder="Название заметки" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Статус</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputClass}>
              <option value="published">published</option>
              <option value="draft">draft</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Категория</label>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputClass}>
              <option value="">Без категории</option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {'— '.repeat(categoryDepth(item, categories))}
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className={labelClass}>Краткое описание</label>
          <input value={excerpt} onChange={(e) => setExcerpt(e.target.value)} className={inputClass} placeholder="Пара строк о сути" />
        </div>
        <div>
          <label className={labelClass}>Теги (через запятую)</label>
          <input value={tags} onChange={(e) => setTags(e.target.value)} className={inputClass} placeholder="bun, react, postgres" />
        </div>
        <div>
          <label className={labelClass}>Содержание (Markdown)</label>
          <textarea
            rows={9}
            value={contentMd}
            onChange={(e) => setContentMd(e.target.value)}
            className={inputClass}
            placeholder="# Заголовок&#10;Текст заметки..."
          />
        </div>
        {error && <p className="text-xs text-red-500">{error}</p>}
      </form>
    </Modal>
  );
}
