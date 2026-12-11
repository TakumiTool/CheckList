import { useState } from 'react';
import type { Master, Task } from '../types';
import { childrenOf, flattenTree } from '../lib/tree';

type Props = {
  master: Master;
  task: Task;
  isNew: boolean;
  onSave: (t: Task) => void;
  onDelete: () => void;
  onClose: () => void;
};

/** 業務の追加・編集フォーム（モーダル） */
export default function TaskForm({ master, task, isNew, onSave, onDelete, onClose }: Props) {
  const [t, setT] = useState<Task>(task);
  const set = (patch: Partial<Task>) => setT({ ...t, ...patch });
  const toggleTag = (id: string) =>
    set({ tagIds: t.tagIds.includes(id) ? t.tagIds.filter((x) => x !== id) : [...t.tagIds, id] });

  // 質問ごとに選択肢チェックボックスを並べる（タグ付けは条件分岐せず全質問を表示）
  const questions = flattenTree(master.tags).filter(({ depth }) => depth % 2 === 0);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-4 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="mb-3 text-lg font-bold">{isNew ? '業務を追加' : '業務を編集'}</h3>
        <div className="space-y-3">
          <label className="block">
            <span className="text-sm font-medium">業務名 *</span>
            <input className="input mt-1" value={t.title} onChange={(e) => set({ title: e.target.value })} autoFocus />
          </label>
          <label className="block">
            <span className="text-sm font-medium">グループ（フェーズ）</span>
            <select className="input mt-1" value={t.groupId} onChange={(e) => set({ groupId: e.target.value })}>
              <option value="">（未分類）</option>
              {flattenTree(master.groups).map(({ node, depth }) => (
                <option key={node.id} value={node.id}>
                  {'　'.repeat(depth)}
                  {node.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium">説明</span>
            <textarea className="input mt-1" rows={2} value={t.description} onChange={(e) => set({ description: e.target.value })} />
          </label>
          <div>
            <div className="text-sm font-medium">対象条件（個別タグ）</div>
            <p className="mb-2 text-xs text-slate-500">
              何も選ばない＝全案件共通。同じ質問内はいずれか（OR）、質問をまたぐとすべて（AND）で一致します。
            </p>
            <div className="space-y-2">
              {questions.map(({ node, depth }) => (
                <div key={node.id} className="rounded-lg bg-slate-50 p-2" style={{ marginLeft: depth * 8 }}>
                  <div className="mb-1 text-xs font-bold text-slate-600">{node.name}</div>
                  <div className="flex flex-wrap gap-1">
                    {childrenOf(master.tags, node.id).map((o) => {
                      const on = t.tagIds.includes(o.id);
                      return (
                        <label
                          key={o.id}
                          className={`flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs ${
                            on ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white'
                          }`}
                        >
                          <input type="checkbox" className="hidden" checked={on} onChange={() => toggleTag(o.id)} />
                          {o.name}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          {!isNew && (
            <button className="btn btn-danger" onClick={() => confirm('この業務を削除しますか？') && onDelete()}>
              削除
            </button>
          )}
          <span className="flex-1" />
          <button className="btn" onClick={onClose}>キャンセル</button>
          <button className="btn btn-primary" disabled={!t.title.trim()} onClick={() => onSave({ ...t, title: t.title.trim() })}>
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
