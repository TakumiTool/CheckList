import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { computeAnswerState, filterTasks } from './filter';
import { parseGroups, parseTags, parseTasks, tasksToCsv, parseChecklist, checklistToCsv } from './csv';

const read = (f: string) => readFileSync(new URL(`../../public/master/${f}`, import.meta.url), 'utf-8');
const groups = parseGroups(read('groups.csv'));
const tags = parseTags(read('tags.csv'));
const { tasks, warnings } = parseTasks(read('tasks.csv'), groups, tags);
const titles = (sel: string[]) => filterTasks(tasks, tags, sel).map((t) => t.id);

describe('サンプルマスター', () => {
  it('警告なしで読み込める', () => {
    expect(warnings).toEqual([]);
    expect(tasks.length).toBe(31);
  });
});

describe('回答状態', () => {
  it('ルート質問のみ表示、空調選択で追加質問が出る', () => {
    expect([...computeAnswerState(tags, []).visibleQuestions].sort()).toEqual(['Q1', 'Q2']);
    expect(computeAnswerState(tags, ['Q1-1']).visibleQuestions.has('Q3')).toBe(true);
  });
  it('親が未選択の選択は無効', () => {
    const st = computeAnswerState(tags, ['Q3-2']); // PACのみ（空調未選択）
    expect(st.effectiveSelected.has('Q3-2')).toBe(false);
  });
});

describe('絞り込み', () => {
  it('未回答なら全案件共通の業務のみ', () => {
    expect(titles([])).toEqual(['K001', 'K023', 'K024', 'K030', 'K031']);
  });
  it('空調・更新・PAC', () => {
    const r = titles(['Q1-1', 'Q2-1', 'Q3-2']);
    expect(r).toContain('K003'); // 空調;更新
    expect(r).toContain('K018'); // PAC
    expect(r).not.toContain('K015'); // FCU
    expect(r).not.toContain('K009'); // 新設
    expect(r).not.toContain('K005'); // 電気
    expect(r).not.toContain('K026'); // 電気;更新 → 電気が不一致
  });
  it('同じ質問内はOR（PAC;GHP;EHP）', () => {
    expect(titles(['Q1-1', 'Q3-3'])).toContain('K004');
  });
  it('親選択肢を外すと子の選択も効かない', () => {
    expect(titles(['Q3-2'])).not.toContain('K018');
  });
});

describe('CSV往復', () => {
  it('業務CSVを書き出して読み直しても同じ', () => {
    const again = parseTasks(tasksToCsv({ groups, tags, tasks }), groups, tags);
    expect(again.warnings).toEqual([]);
    expect(again.tasks).toEqual(tasks);
  });
  it('チェックリストCSV（日本語ステータス、日付揺れ）', () => {
    const items = parseChecklist('task_id,group,title,due_date,status\nK1,施工前確認 > 現地調査,調査,2026/1/5,完了\n', groups);
    expect(items[0]).toMatchObject({ groupId: 'G1-1', dueDate: '2026-01-05', status: 'done' });
    expect(checklistToCsv(items)).toContain('完了');
  });
});
