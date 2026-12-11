import Papa from 'papaparse';
import type { ChecklistItem, Group, Master, Status, Tag, Task, TreeNode } from '../types';
import { STATUS_LABEL, STATUSES } from '../types';
import { depthMap, newId, pathName } from './tree';
import { isQuestion } from './filter';

type Row = Record<string, string>;

/* ---------- 汎用 ---------- */

/** UTF-8（BOM有無）/ Shift_JIS（Excel既定の保存形式）を自動判別して読み込む */
export async function readFileText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^﻿/, '');
  } catch {
    return new TextDecoder('shift_jis').decode(buf);
  }
}

export function parseCsv(text: string): Row[] {
  const res = Papa.parse<Row>(text.replace(/^﻿/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim().toLowerCase(),
    transform: (v) => (v ?? '').trim(),
  });
  return res.data;
}

/** Excel で文字化けしないよう BOM 付き UTF-8 で出力 */
export function toCsv(rows: Record<string, string | number>[], headers: string[]): string {
  return '﻿' + Papa.unparse({ fields: headers, data: rows.map((r) => headers.map((h) => r[h] ?? '')) });
}

export function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const pick = (r: Row, ...keys: string[]) => {
  for (const k of keys) if (r[k] !== undefined && r[k] !== '') return r[k];
  return '';
};
const num = (s: string, fallback: number) => (s !== '' && !isNaN(Number(s)) ? Number(s) : fallback);

/* ---------- ツリー（groups.csv / tags.csv） ---------- */

function parseTree(text: string, idKey: string, prefix: string): TreeNode[] {
  return parseCsv(text)
    .filter((r) => pick(r, 'name'))
    .map((r, i) => ({
      id: pick(r, idKey, 'id') || newId(prefix),
      parentId: pick(r, 'parent_id', 'parent'),
      name: pick(r, 'name'),
      sort: num(pick(r, 'sort'), i + 1),
    }));
}

export const parseGroups = (text: string): Group[] => parseTree(text, 'group_id', 'G');
export const parseTags = (text: string): Tag[] => parseTree(text, 'tag_id', 'T');

export const groupsToCsv = (groups: Group[]) =>
  toCsv(
    groups.map((g) => ({ group_id: g.id, parent_id: g.parentId, name: g.name, sort: g.sort })),
    ['group_id', 'parent_id', 'name', 'sort'],
  );

export const tagsToCsv = (tags: Tag[]) =>
  toCsv(
    tags.map((t) => ({ tag_id: t.id, parent_id: t.parentId, name: t.name, sort: t.sort })),
    ['tag_id', 'parent_id', 'name', 'sort'],
  );

/* ---------- 業務（tasks.csv） ---------- */

/**
 * tags 列は「;」区切り。各要素はタグID か 選択肢名 のどちらでも可。
 * group_id 列はグループID か グループ名 でも可。
 */
export function parseTasks(text: string, groups: Group[], tags: Tag[]): { tasks: Task[]; warnings: string[] } {
  const warnings: string[] = [];
  const depths = depthMap(tags);
  const options = tags.filter((t) => !isQuestion(depths, t.id));
  const optById = new Map(options.map((t) => [t.id, t]));
  const optByName = new Map<string, Tag[]>();
  for (const t of options) optByName.set(t.name, [...(optByName.get(t.name) ?? []), t]);
  const groupIds = new Set(groups.map((g) => g.id));
  const groupByName = new Map(groups.map((g) => [g.name, g]));

  const tasks = parseCsv(text)
    .filter((r) => pick(r, 'title'))
    .map((r, i) => {
      const title = pick(r, 'title');
      const g = pick(r, 'group_id', 'group');
      let groupId = '';
      if (groupIds.has(g)) groupId = g;
      else if (groupByName.has(g)) groupId = groupByName.get(g)!.id;
      else if (g) warnings.push(`「${title}」: グループ「${g}」が見つかりません`);

      const tagIds: string[] = [];
      for (const token of pick(r, 'tags').split(/[;；]/).map((s) => s.trim()).filter(Boolean)) {
        if (optById.has(token)) tagIds.push(token);
        else if (optByName.get(token)?.length === 1) tagIds.push(optByName.get(token)![0].id);
        else if ((optByName.get(token)?.length ?? 0) > 1)
          warnings.push(`「${title}」: タグ名「${token}」が複数あるためIDで指定してください`);
        else warnings.push(`「${title}」: タグ「${token}」が見つかりません`);
      }
      return {
        id: pick(r, 'task_id', 'id') || newId('K'),
        groupId,
        title,
        description: pick(r, 'description'),
        tagIds: [...new Set(tagIds)],
        sort: num(pick(r, 'sort'), i + 1),
      };
    });
  return { tasks, warnings };
}

/** タグは編集しやすいよう名前で出力（名前が重複する場合のみID） */
export function tasksToCsv(master: Master): string {
  const nameCount = new Map<string, number>();
  for (const t of master.tags) nameCount.set(t.name, (nameCount.get(t.name) ?? 0) + 1);
  const byId = new Map(master.tags.map((t) => [t.id, t]));
  return toCsv(
    master.tasks.map((t) => ({
      task_id: t.id,
      group_id: t.groupId,
      title: t.title,
      description: t.description,
      tags: t.tagIds
        .map((id) => byId.get(id))
        .filter((x): x is Tag => !!x)
        .map((x) => (nameCount.get(x.name) === 1 ? x.name : x.id))
        .join(';'),
      sort: t.sort,
    })),
    ['task_id', 'group_id', 'title', 'description', 'tags', 'sort'],
  );
}

/* ---------- プロジェクトのチェックリスト ---------- */

const PROJECT_HEADERS = ['task_id', 'group', 'title', 'description', 'due_date', 'status', 'memo'];

export function checklistToCsv(items: ChecklistItem[]): string {
  return toCsv(
    items.map((it) => ({
      task_id: it.taskId,
      group: it.groupPath,
      title: it.title,
      description: it.description,
      due_date: it.dueDate,
      status: STATUS_LABEL[it.status],
      memo: it.memo,
    })),
    PROJECT_HEADERS,
  );
}

function parseStatus(s: string): Status {
  const found = STATUSES.find((k) => k === s || STATUS_LABEL[k] === s);
  return found ?? 'todo';
}

function normalizeDate(s: string): string {
  const m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '';
}

export function parseChecklist(text: string, groups: Group[]): ChecklistItem[] {
  const byPath = new Map(groups.map((g) => [pathName(groups, g.id), g.id]));
  return parseCsv(text)
    .filter((r) => pick(r, 'title'))
    .map((r) => {
      const groupPath = pick(r, 'group');
      return {
        taskId: pick(r, 'task_id') || newId('C'),
        groupId: byPath.get(groupPath) ?? '',
        groupPath,
        title: pick(r, 'title'),
        description: pick(r, 'description'),
        dueDate: normalizeDate(pick(r, 'due_date')),
        status: parseStatus(pick(r, 'status')),
        memo: pick(r, 'memo'),
      };
    });
}
