import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, FileText, FolderOpen, Home, LinkIcon } from 'lucide-react';
import { cx } from '../lib/utils';

const NAV_ITEMS = [
  { to: '/notes', label: 'Заметки', icon: FileText },
  { to: '/files', label: 'Файлы', icon: FolderOpen },
  { to: '/links', label: 'Ссылки', icon: LinkIcon },
  { to: '/books', label: 'Книги', icon: BookOpen },
];

export default function Layout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const isHome = location.pathname === '/';

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900 antialiased">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
          <div className="flex items-center gap-4">
            {!isHome && (
              <button
                onClick={() => navigate(-1)}
                className="flex items-center gap-1.5 text-sm text-slate-500 transition-colors hover:text-slate-800"
              >
                <ArrowLeft size={16} />
                <span>Назад</span>
              </button>
            )}
            <Link to="/" className="group flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 transition-colors group-hover:bg-slate-700">
                <span className="text-sm font-bold text-white">M</span>
              </div>
              <span className="hidden font-semibold text-slate-800 sm:block">MyNotes</span>
            </Link>
          </div>

          <div className="flex items-center gap-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
              const active = location.pathname.startsWith(to);
              return (
                <Link
                  key={to}
                  to={to}
                  className={cx(
                    'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-all duration-200',
                    active
                      ? 'bg-slate-100 font-medium text-slate-900'
                      : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800',
                  )}
                >
                  <Icon size={16} />
                  <span className="hidden md:inline">{label}</span>
                </Link>
              );
            })}
            {!isHome && (
              <Link
                to="/"
                className="ml-2 hidden items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-sm text-white transition-all duration-200 hover:bg-slate-700 sm:flex"
              >
                <Home size={16} />
                На главную
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-400">
        © 2026 MyNotes
      </footer>
    </div>
  );
}
