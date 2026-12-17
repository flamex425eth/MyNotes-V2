import { useEffect, useState } from 'react';
import { api, type Category } from './api';

export function useCategories(): Category[] {
  const [categories, setCategories] = useState<Category[]>([]);
  useEffect(() => {
    let cancelled = false;
    api
      .listCategories()
      .then((res) => {
        if (!cancelled) setCategories(res.items);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return categories;
}

/** Уровень вложенности категории (для отступов в select) */
export function categoryDepth(category: Category, all: Category[]): number {
  let depth = 0;
  let parentId = category.parent_id;
  while (parentId != null) {
    depth += 1;
    const parent = all.find((item) => item.id === parentId);
    parentId = parent ? parent.parent_id : null;
  }
  return depth;
}
