import type { Tag } from '../lib/api';
import { cx } from '../lib/utils';

interface TagListProps {
  tags: Tag[];
  activeTag?: string | null;
  onTagClick?: (slug: string) => void;
}

export default function TagList({ tags, activeTag, onTagClick }: TagListProps) {
  if (tags.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <button
          key={tag.slug}
          type="button"
          disabled={!onTagClick}
          onClick={() => onTagClick?.(tag.slug)}
          className={cx(
            'rounded-full border px-2 py-0.5 text-xs transition-all duration-200',
            activeTag === tag.slug
              ? 'border-slate-800 bg-slate-800 text-white'
              : 'border-slate-200 bg-white text-slate-500 hover:border-slate-400 hover:text-slate-700',
            !onTagClick && 'cursor-default',
          )}
        >
          {tag.name}
        </button>
      ))}
    </div>
  );
}
