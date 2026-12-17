import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar, ExternalLink, FileIcon, HardDrive, Upload } from 'lucide-react';
import SidebarTree from '../components/SidebarTree';
import SearchBar from '../components/SearchBar';
import Modal, { ConfirmModal } from '../components/Modal';
import { api, type FileItem } from '../lib/api';
import { useCategories, categoryDepth } from '../lib/hooks';
import { formatDate, formatSize, inputClass, labelClass } from '../lib/utils';

export default function FilesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get('category');
  const q = searchParams.get('q') ?? '';

  const [files, setFiles] = useState<FileItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<FileItem | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadCategory, setUploadCategory] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const categories = useCategories();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listFiles({ category: category ?? undefined, q: q || undefined });
      setFiles(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки');
    } finally {
      setLoading(false);
    }
  }, [category, q]);

  useEffect(() => {
    void load();
  }, [load]);

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (value === null || value === '') next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  const upload = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedFile) return;
    setUploading(true);
    setUploadError(null);
    try {
      const form = new FormData();
      form.append('file', selectedFile);
      if (uploadCategory) form.append('category_id', uploadCategory);
      form.append('is_public', String(isPublic));
      await api.uploadFile(form);
      setSelectedFile(null);
      setUploadCategory('');
      setIsPublic(true);
      void load();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Ошибка загрузки файла');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-7xl gap-6 px-4 py-6">
      <aside className="w-64 shrink-0">
        <SidebarTree activeSlug={category} onSelect={(slug) => setParam('category', slug)} onChanged={load} />
      </aside>

      <main className="min-w-0 flex-1">
        <form
          onSubmit={(event) => void upload(event)}
          className="mb-6 rounded-xl border border-slate-200 bg-white p-4"
        >
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">Загрузка файла</h2>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className={labelClass}>Файл</label>
              <input
                type="file"
                onChange={(event: ChangeEvent<HTMLInputElement>) => setSelectedFile(event.target.files?.[0] ?? null)}
                className="w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:text-slate-700 transition-all duration-200 hover:file:bg-slate-200"
              />
            </div>
            <div className="sm:w-52">
              <label className={labelClass}>Категория</label>
              <select value={uploadCategory} onChange={(e) => setUploadCategory(e.target.value)} className={inputClass}>
                <option value="">Без категории</option>
                {categories.map((item) => (
                  <option key={item.id} value={item.id}>
                    {'— '.repeat(categoryDepth(item, categories))}
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
            <label className="flex select-none items-center gap-2 pb-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-200"
              />
              Публичный
            </label>
            <button
              type="submit"
              disabled={!selectedFile || uploading}
              className="flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm text-white transition-all duration-200 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Upload size={16} />
              {uploading ? 'Загрузка...' : 'Загрузить'}
            </button>
          </div>
          {uploadError && <p className="mt-2 text-xs text-red-500">{uploadError}</p>}
        </form>

        <div className="mb-4">
          <SearchBar value={q} onChange={(value) => setParam('q', value)} placeholder="Поиск по файлам..." />
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
        )}

        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((index) => (
              <div key={index} className="h-16 animate-pulse rounded-xl border border-slate-200 bg-slate-50" />
            ))}
          </div>
        ) : files.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-16 text-center text-slate-400">
            <p>Пока ничего нет</p>
            <p className="mt-1 text-sm">Загрузите первый файл</p>
          </div>
        ) : (
          <div className="space-y-2">
            {files.map((file) => (
              <FileRow key={file.id} file={file} onDelete={() => setDeleting(file)} />
            ))}
            <p className="pt-1 text-xs text-slate-400">Всего: {total}</p>
          </div>
        )}
      </main>

      <ConfirmModal
        open={deleting !== null}
        title="Удалить файл?"
        message={deleting ? `Файл «${deleting.name}» будет удалён с сервера.` : ''}
        onConfirm={() => {
          if (deleting) {
            void api
              .deleteFile(deleting.id)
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

function FileRow({ file, onDelete }: { file: FileItem; onDelete: () => void }) {
  const isImage = !!file.mime && file.mime.startsWith('image/');
  return (
    <div className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-3 transition-all duration-200 hover:border-slate-300 hover:shadow-sm">
      {isImage ? (
        <img src={file.path} alt={file.name} className="h-14 w-14 shrink-0 rounded-lg border border-slate-200 object-cover" />
      ) : (
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-slate-100">
          <FileIcon size={20} className="text-slate-500" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <a
          href={file.path}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 truncate text-sm font-medium text-slate-800 transition-colors hover:text-sky-700"
        >
          <span className="truncate">{file.name}</span>
          <ExternalLink size={12} className="shrink-0 text-slate-400" />
        </a>
        <div className="mt-1 flex items-center gap-3 text-xs text-slate-400">
          {file.category_name && <span>{file.category_name}</span>}
          <span className="flex items-center gap-1">
            <HardDrive size={12} />
            {formatSize(file.size)}
          </span>
          <span className="flex items-center gap-1">
            <Calendar size={12} />
            {formatDate(file.created_at)}
          </span>
          {!file.is_public && <span className="rounded bg-slate-100 px-1.5 py-0.5">приватный</span>}
        </div>
      </div>
      <button
        onClick={onDelete}
        className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600 opacity-0 transition-all duration-200 hover:border-red-200 hover:text-red-500 group-hover:opacity-100"
      >
        Удалить
      </button>
    </div>
  );
}
