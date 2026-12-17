import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Cpu, FileText, FolderOpen, LinkIcon } from 'lucide-react';
import Motherboard3D from '../components/Motherboard3D';
import TagList from '../components/TagList';
import { api, type Note } from '../lib/api';
import { formatDate } from '../lib/utils';

interface Counts {
  notes: number;
  files: number;
  links: number;
  books: number;
}

export default function HomePage() {
  const [title, setTitle] = useState('MyNotes');
  const [description, setDescription] = useState('Мои заметки, идеи и знания в одном месте.');
  const [latest, setLatest] = useState<Note[]>([]);
  const [counts, setCounts] = useState<Counts>({ notes: 0, files: 0, links: 0, books: 0 });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [settings, published, notesRes, filesRes, linksRes, booksRes] = await Promise.all([
          api.getSettings(),
          api.listNotes({ limit: 20 }),
          api.listNotes({ limit: 1 }),
          api.listFiles({ limit: 1 }),
          api.listLinks({ limit: 1 }),
          api.listBooks({ limit: 1 }),
        ]);
        if (cancelled) return;
        if (settings.site_title) setTitle(settings.site_title);
        if (settings.site_description) setDescription(settings.site_description);
        setLatest(published.items.filter((note) => note.status === 'published').slice(0, 5));
        setCounts({
          notes: notesRes.total,
          files: filesRes.total,
          links: linksRes.total,
          books: booksRes.total,
        });
      } catch {
        // сервер недоступен — показываем дефолтные значения
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-12 text-center">
        <h1 className="mb-3 text-4xl font-bold text-slate-900">{title}</h1>
        <p className="mx-auto max-w-xl text-lg text-slate-500">{description}</p>
      </div>

      <div className="mb-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <QuickLink to="/notes" icon={<FileText size={24} />} title="Заметки" description="Идеи и конспекты" count={counts.notes} color="bg-sky-50 text-sky-600" />
        <QuickLink to="/files" icon={<FolderOpen size={24} />} title="Файлы" description="Документы и медиа" count={counts.files} color="bg-emerald-50 text-emerald-600" />
        <QuickLink to="/links" icon={<LinkIcon size={24} />} title="Ссылки" description="Закладки и ресурсы" count={counts.links} color="bg-purple-50 text-purple-600" />
        <QuickLink to="/books" icon={<BookOpen size={24} />} title="Книги" description="Библиотека" count={counts.books} color="bg-amber-50 text-amber-600" />
      </div>

      <div className="mb-12">
        <div className="mb-4 flex items-center gap-2">
          <Cpu size={20} className="text-slate-600" />
          <h2 className="text-xl font-semibold text-slate-800">3D Модель оборудования</h2>
        </div>
        <p className="mb-4 text-sm text-slate-500">
          Наведите на компонент материнской платы, чтобы увидеть его название. Кликните для перехода к заметкам
          категории.
        </p>
        <Motherboard3D />
      </div>

      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-slate-800">Последние заметки</h2>
          <Link to="/notes" className="text-sm text-sky-600 transition-colors hover:text-sky-700">
            Все заметки →
          </Link>
        </div>
        {latest.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center text-slate-400">
            <p>Пока ничего нет</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {latest.map((note) => (
              <Link
                key={note.id}
                to="/notes"
                className="group rounded-xl border border-slate-200 bg-white p-4 transition-all duration-200 hover:border-slate-300 hover:shadow-sm"
              >
                <h3 className="mb-1 font-medium text-slate-800 transition-colors group-hover:text-sky-700">
                  {note.title}
                </h3>
                <TagList tags={note.tags} />
                {note.excerpt && <p className="mt-2 line-clamp-2 text-sm text-slate-500">{note.excerpt}</p>}
                <div className="mt-3 text-xs text-slate-400">{formatDate(note.updated_at)}</div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function QuickLink({
  to,
  icon,
  title,
  description,
  count,
  color,
}: {
  to: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  count: number;
  color: string;
}) {
  return (
    <Link
      to={to}
      className="group rounded-xl border border-slate-200 bg-white p-5 transition-all duration-200 hover:border-slate-300 hover:shadow-sm"
    >
      <div
        className={`mb-3 flex h-10 w-10 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-110 ${color}`}
      >
        {icon}
      </div>
      <div className="flex items-center justify-between">
        <h3 className="font-medium text-slate-800">{title}</h3>
        <span className="text-xs text-slate-400">{count}</span>
      </div>
      <p className="text-sm text-slate-500">{description}</p>
    </Link>
  );
}
