import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar, ExternalLink, Plus } from 'lucide-react';
import SidebarTree from '../components/SidebarTree';
import SearchBar from '../components/SearchBar';
import TagList from '../components/TagList';
import Modal, { ConfirmModal, ModalFooter } from '../components/Modal';
import { api, inputToTags, tagsToInput, type LinkItem, type Tag } from '../lib/api';
import { useCategories, categoryDepth } from '../lib/hooks';
import { formatDate, inputClass, labelClass } from '../lib/utils';

export default function LinksPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get('category');
  const q = searchParams.get('q') ?? '';
  const tag = searchParams.get('tag');

  const [links, setLinks] = useState<LinkItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LinkItem | null>(null);
  const [deleting, setDeleting] = useState<LinkItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listLinks({
        category: category ?? undefined,
        q: q || undefined,
        tag: tag ?? undefined,
      });
      setLinks(res.items);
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
    links.forEach((link) => link.tags.forEach((item) => map.set(item.slug, item)));
    return [...map.values()];
  }, [links]);

  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-7xl gap-6 px-4 py-6">
      <aside className="w-64 shrink-0">
        <SidebarTree activeSlug={category} onSelect={(slug) => setParam('category', slug)} onChanged={load} />
      </aside>

      <main className="min-w-0 flex-1">
        <div className="mb-6 space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <SearchBar value={q} onChange={(value) => setParam('q', value)} placeholder="Поиск по ссылкам..." />
            </div>
            <button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm text-white transition-all duration-200 hover:bg-slate-700"
            >
              <Plus size={16} />
              Ссылка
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
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-slate-50" />
            ))}
          </div>
        ) : links.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-16 text-center text-slate-400">
            <p>Пока ничего нет</p>
            <p className="mt-1 text-sm">Добавьте первую ссылку</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {links.map((link) => (
              <LinkCard
                key={link.id}
                link={link}
                activeTag={tag}
                onTagClick={(slug) => setParam('tag', tag === slug ? null : slug)}
                onEdit={() => {
                  setEditing(link);
                  setFormOpen(true);
                }}
                onDelete={() => setDeleting(link)}
              />
            ))}
            <p className="col-span-full pt-1 text-xs text-slate-400">Всего: {total}</p>
          </div>
        )}
      </main>

      <LinkForm
        key={editing?.id ?? 'new'}
        open={formOpen}
        link={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          void load();
        }}
      />

      <ConfirmModal
        open={deleting !== null}
        title="Удалить ссылку?"
        message={deleting ? `Ссылка «${deleting.title}» будет удалена.` : ''}
        onConfirm={() => {
          if (deleting) {
            void api
              .deleteLink(deleting.id)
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

function LinkCard({
  link,
  activeTag,
  onTagClick,
  onEdit,
  onDelete,
}: {
  link: LinkItem;
  activeTag: string | null;
  onTagClick: (slug: string) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  let host = link.url;
  try {
    host = new URL(link.url).host;
  } catch {
    // оставляем url как есть
  }
  return (
    <div className="group rounded-xl border border-slate-200 bg-white p-4 transition-all duration-200 hover:border-slate-300 hover:shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <a
            href={link.url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 font-medium text-slate-800 transition-colors hover:text-sky-700"
          >
            <span className="truncate">{link.title}</span>
            <ExternalLink size={14} className="shrink-0 text-slate-400" />
          </a>
          <span className="text-xs text-slate-400">{host}</span>
        </div>
        <div className="flex shrink-0 gap-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <button
            onClick={onEdit}
            className="rounded-lg border border-slate-200 px-2 py-0.5 text-xs text-slate-600 transition-all duration-200 hover:border-slate-300 hover:text-slate-900"
          >
            Изменить
          </button>
          <button
            onClick={onDelete}
            className="rounded-lg border border-slate-200 px-2 py-0.5 text-xs text-slate-600 transition-all duration-200 hover:border-red-200 hover:text-red-500"
          >
            Удалить
          </button>
        </div>
      </div>
      {link.description && <p className="mt-2 line-clamp-2 text-sm text-slate-500">{link.description}</p>}
      <div className="mt-3 flex items-center justify-between gap-2">
        <TagList tags={link.tags} activeTag={activeTag} onTagClick={onTagClick} />
        <span className="flex shrink-0 items-center gap-1 text-xs text-slate-400">
          <Calendar size={12} />
          {formatDate(link.created_at)}
        </span>
      </div>
    </div>
  );
}

function LinkForm({
  open,
  link,
  onClose,
  onSaved,
}: {
  open: boolean;
  link: LinkItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const categories = useCategories();
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [tags, setTags] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(link?.title ?? '');
    setUrl(link?.url ?? '');
    setDescription(link?.description ?? '');
    setCategoryId(link?.category_id != null ? String(link.category_id) : '');
    setTags(tagsToInput(link?.tags));
    setError(null);
  }, [open, link]);

  const submit = async () => {
    if (!title.trim() || !url.trim()) return;
    setBusy(true);
    setError(null);
    const data = {
      title: title.trim(),
      url: url.trim(),
      description: description.trim(),
      category_id: categoryId ? Number(categoryId) : null,
      tags: inputToTags(tags),
    };
    try {
      if (link) await api.updateLink(link.id, data);
      else await api.createLink(data);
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
      title={link ? 'Редактировать ссылку' : 'Новая ссылка'}
      onClose={onClose}
      footer={
        <ModalFooter
          onCancel={onClose}
          onSave={submit}
          busy={busy}
          disabled={!title.trim() || !url.trim()}
          saveLabel={link ? 'Сохранить' : 'Добавить'}
        />
      }
    >
      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void submit();
        }}
        className="space-y-3"
      >
        <div>
          <label className={labelClass}>Название</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder="Bun docs" />
        </div>
        <div>
          <label className={labelClass}>URL</label>
          <input value={url} onChange={(e) => setUrl(e.target.value)} className={inputClass} placeholder="https://bun.sh/docs" />
        </div>
        <div>
          <label className={labelClass}>Описание</label>
          <input value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} placeholder="Коротко о чём ссылка" />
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
        <div>
          <label className={labelClass}>Теги (через запятую)</label>
          <input value={tags} onChange={(e) => setTags(e.target.value)} className={inputClass} placeholder="docs, bun" />
        </div>
        {error && <p className="text-xs text-red-500">{error}</p>}
      </form>
    </Modal>
  );
}
