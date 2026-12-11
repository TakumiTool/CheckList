import type { Tag, Task } from '../types';
import { depthMap } from './tree';

/**
 * 個別タグツリーの役割を深さで判定する。
 * 深さ偶数（0,2,4…）＝質問、奇数＝選択肢。
 */
export function isQuestion(depths: Map<string, number>, id: string): boolean {
  return (depths.get(id) ?? 0) % 2 === 0;
}

export type AnswerState = {
  /** 表示すべき質問ID */
  visibleQuestions: Set<string>;
  /** 有効な（表示中の質問に属する）選択済み選択肢ID */
  effectiveSelected: Set<string>;
};

/**
 * 回答状態の計算。
 * - ルートの質問は常に表示
 * - 選択肢の下にある質問は、その選択肢が選ばれている時だけ表示
 * - 非表示の質問に残っている選択は無効扱い
 */
export function computeAnswerState(tags: Tag[], selected: Iterable<string>): AnswerState {
  const sel = new Set(selected);
  const ids = new Set(tags.map((t) => t.id));
  const visibleQuestions = new Set<string>();
  const effectiveSelected = new Set<string>();

  const walkQuestion = (q: Tag) => {
    visibleQuestions.add(q.id);
    for (const opt of tags.filter((t) => t.parentId === q.id)) {
      if (!sel.has(opt.id)) continue;
      effectiveSelected.add(opt.id);
      for (const sub of tags.filter((t) => t.parentId === opt.id)) walkQuestion(sub);
    }
  };
  for (const root of tags.filter((t) => t.parentId === '' || !ids.has(t.parentId))) walkQuestion(root);
  return { visibleQuestions, effectiveSelected };
}

/**
 * 業務が回答条件に一致するか。
 * - 業務のタグを「所属する質問」ごとにまとめる
 * - 同じ質問内は OR、異なる質問間は AND
 * - その質問のタグを持たない業務は、その質問では絞り込まない
 * - 質問自体が非表示（親の選択肢が未選択）なら不一致
 */
export function matchTask(task: Task, tags: Tag[], state: AnswerState): boolean {
  const byId = new Map(tags.map((t) => [t.id, t]));
  const optsByQuestion = new Map<string, string[]>();
  for (const tid of task.tagIds) {
    const t = byId.get(tid);
    if (!t || !t.parentId) continue; // 不明なタグ・質問そのものは無視
    const arr = optsByQuestion.get(t.parentId) ?? [];
    arr.push(tid);
    optsByQuestion.set(t.parentId, arr);
  }
  for (const [q, opts] of optsByQuestion) {
    if (!state.visibleQuestions.has(q)) return false;
    if (!opts.some((o) => state.effectiveSelected.has(o))) return false;
  }
  return true;
}

export function filterTasks(tasks: Task[], tags: Tag[], selected: Iterable<string>): Task[] {
  const state = computeAnswerState(tags, selected);
  return tasks.filter((t) => matchTask(t, tags, state));
}

/** 選択肢タグのみを返す（業務へのタグ付け候補） */
export function optionTags(tags: Tag[]): Tag[] {
  const d = depthMap(tags);
  return tags.filter((t) => !isQuestion(d, t.id));
}
