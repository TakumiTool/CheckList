import type { ChecklistItem } from '../types';

export function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function isOverdue(item: ChecklistItem, today = todayStr()): boolean {
  return !!item.dueDate && item.dueDate < today && item.status !== 'done' && item.status !== 'na';
}

/** 進捗：対象外を除いた件数に対する完了率 */
export function progressOf(items: ChecklistItem[]) {
  const total = items.filter((i) => i.status !== 'na').length;
  const done = items.filter((i) => i.status === 'done').length;
  const today = todayStr();
  const overdue = items.filter((i) => isOverdue(i, today)).length;
  return { total, done, overdue, rate: total ? Math.round((done / total) * 100) : 0 };
}
