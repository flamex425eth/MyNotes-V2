import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Folder, FolderOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, type Category } from '../lib/api';
import { cx, inputClass } from '../lib/utils';
import Modal, { ConfirmModal, ModalFooter } from './Modal';

interface SidebarTreeProps {
  activeSlug: string | null;
  onSelect: (slug: string | null) => void;
  onChanged?: () => void;
}

interface TreeNode extends Category {
  children: TreeNode[];
}

function buildTree(items: Category[]): TreeNode[] {
  const nodes = new Map<number, TreeNode>();
  items.forEach((item) => nodes.set(item.id, { ...item, children: [] }));
  const roots: TreeNode[] = [];
  nodes.forEach((node) => {
    const parent = node.parent_id != null ? nodes.get(node.parent_id) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  });
  const sortRec = (list: TreeNode[]) => {
    list.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    list.forEach((item) => sortRec(item.children));
  };
  sortRec(roots);
  return roots;
}

interface FormState {
  mode: 'create' | 'rename';
  category: Category | null;
  parentId: number | null;
}

export default function SidebarTree({ activeSlug, onSelect, onChanged }: SidebarTreeProps) {
  const [items, setItems] = useState<Category[]>([]);
  const [form, setForm] = useState<FormState | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = () => {
    api
      .listCategories()
      .then((res) => setItems(res.items))
      .catch(() => {});
  };

  useEffect(() => {
    reload();
  }, []);

  const tree = useMemo(() => buildTree(items), [items]);

  const openCreate = (parentId: number | null) => {
    setName('');
    setError(null);
    setForm({ mode: 'create', category: null, parentId });
  };

  const openRename = (category: Category) => {
    setName(category.name);
    setError(null);
    setForm({ mode: 'rename', category, parentId: category.parent_id });
  };

  const submit = async () => {
    if (!form) return;
    const trimmed = name.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    try {
      if (form.mode === 'create') {
        await api.createCategory({ name: trimmed, parent_id: form.parentId });
      } else if (form.category) {
        await api.updateCategory(form.category.id, {
          name: trimmed,
          parent_id: form.category.parent_id,
        });
      }
      setForm(null);
      reload();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить категорию');
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await api.deleteCategory(deleting.id);
      if (deleting.slug === activeSlug) onSelect(null);
      setDeleting(null);
      reload();
      onChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось удалить категорию');
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Категории</span>
        <button
          onClick={() => openCreate(null)}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-sky-600 transition-all duration-200 hover:bg-sky-50"
        >
          <Plus size={14} />
          Категория
        </button>
      </div>

      <nav className="p-1.5">
        <button
          onClick={() => onSelect(null)}
          className={cx(
            'w-full rounded-lg px-3 py-2 text-left text-sm transition-all duration-200',
            activeSlug === null
              ? 'bg-slate-100 font-medium text-slate-900'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800',
          )}
        >
          Все
        </button>
        {tree.map((node) => (
          <TreeNodeRow
            key={node.id}
            node={node}
            level={0}
            activeSlug={activeSlug}
            onSelect={onSelect}
            onRename={openRename}
            onRequestDelete={setDeleting}
            onAddChild={openCreate}
          />
        ))}
      </nav>

      <Modal
        open={form !== null}
        title={form?.mode === 'rename' ? 'Переименовать категорию' : 'Новая категория'}
        onClose={() => setForm(null)}
        footer={
          <ModalFooter onCancel={() => setForm(null)} onSave={submit} busy={busy} disabled={!name.trim()} />
        }
      >
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void submit();
          }}
          placeholder="Название категории"
          className={inputClass}
        />
        {form?.mode === 'create' && form.parentId != null && (
          <p className="mt-2 text-xs text-slate-400">
            Вложена в: {items.find((item) => item.id === form.parentId)?.name ?? '—'}
          </p>
        )}
        {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
      </Modal>

      <ConfirmModal
        open={deleting !== null}
        title="Удалить категорию?"
        message={
          deleting
            ? `Категория «${deleting.name}» будет удалена. Заметки, файлы, ссылки и книги сохранятся, но останутся без категории.`
            : ''
        }
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}

function TreeNodeRow({
  node,
  level,
  activeSlug,
  onSelect,
  onRename,
  onRequestDelete,
  onAddChild,
}: {
  node: TreeNode;
  level: number;
  activeSlug: string | null;
  onSelect: (slug: string | null) => void;
  onRename: (category: Category) => void;
  onRequestDelete: (category: Category) => void;
  onAddChild: (parentId: number | null) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = node.children.length > 0;
  const isActive = activeSlug === node.slug;

  return (
    <div>
      <div
        className={cx(
          'group flex items-center gap-1 rounded-lg pr-1 transition-all duration-200',
          isActive ? 'bg-slate-100' : 'hover:bg-slate-50',
        )}
      >
        <button
          onClick={() => {
            if (hasChildren) setExpanded(!expanded);
            onSelect(isActive ? null : node.slug);
          }}
          style={{ paddingLeft: level * 14 + 8 }}
          className={cx(
            'flex min-w-0 flex-1 items-center gap-1.5 py-2 text-left text-sm',
            isActive ? 'font-medium text-slate-900' : 'text-slate-600 hover:text-slate-800',
          )}
        >
          {hasChildren ? (
            <ChevronRight
              size={14}
              className={cx('shrink-0 text-slate-400 transition-transform duration-200', expanded && 'rotate-90')}
            />
          ) : (
            <span className="w-3.5 shrink-0" />
          )}
          {expanded && hasChildren ? (
            <FolderOpen size={15} className="shrink-0 text-slate-400" />
          ) : (
            <Folder size={15} className="shrink-0 text-slate-400" />
          )}
          <span className="truncate">{node.name}</span>
        </button>
        <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
          <button
            onClick={() => onAddChild(node.id)}
            title="Добавить дочернюю категорию"
            className="rounded p-1 text-slate-400 transition-colors hover:bg-white hover:text-sky-600"
          >
            <Plus size={13} />
          </button>
          <button
            onClick={() => onRename(node)}
            title="Переименовать"
            className="rounded p-1 text-slate-400 transition-colors hover:bg-white hover:text-slate-700"
          >
            <Pencil size={13} />
          </button>
          <button
            onClick={() => onRequestDelete(node)}
            title="Удалить"
            className="rounded p-1 text-slate-400 transition-colors hover:bg-white hover:text-red-500"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {hasChildren && expanded && (
        <div className="animate-in">
          {node.children.map((child) => (
            <TreeNodeRow
              key={child.id}
              node={child}
              level={level + 1}
              activeSlug={activeSlug}
              onSelect={onSelect}
              onRename={onRename}
              onRequestDelete={onRequestDelete}
              onAddChild={onAddChild}
            />
          ))}
        </div>
      )}
    </div>
  );
}
