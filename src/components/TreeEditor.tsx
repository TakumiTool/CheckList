import { useState } from 'react';
import type { TreeNode } from '../types';
import { childrenOf, descendantIds, flattenTree, moveNode, newId } from '../lib/tree';

type Props<T extends TreeNode> = {
  nodes: T[];
  onChange: (nodes: T[], removedIds?: Set<string>) => void;
  idPrefix: string;
  /** 各ノードの役割ラベル（個別タグの「質問／選択肢」表示用） */
  kindOf?: (depth: number) => { label: string; className: string; childLabel: string };
  rootAddLabel: string;
  countOf?: (id: string) => number;
};

/** ツリー構造の追加・名称変更・並べ替え・削除 */
export default function TreeEditor<T extends TreeNode>({ nodes, onChange, idPrefix, kindOf, rootAddLabel, countOf }: Props<T>) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const add = (parentId: string, label: string) => {
    const name = prompt(`${label}の名前`);
    if (!name?.trim()) return;
    const sort = childrenOf(nodes, parentId).length + 1;
    onChange([...nodes, { id: newId(idPrefix), parentId, name: name.trim(), sort } as T]);
  };

  const remove = (n: T) => {
    const ids = descendantIds(nodes, n.id);
    const extra = ids.size > 1 ? `（配下の ${ids.size - 1} 件も削除されます）` : '';
    if (!confirm(`「${n.name}」を削除しますか？${extra}`)) return;
    onChange(nodes.filter((x) => !ids.has(x.id)), ids);
  };

  const commit = (n: T) => {
    if (draft.trim()) onChange(nodes.map((x) => (x.id === n.id ? { ...x, name: draft.trim() } : x)));
    setEditing(null);
  };

  return (
    <div className="card overflow-hidden">
      {flattenTree(nodes).map(({ node, depth }) => {
        const kind = kindOf?.(depth);
        return (
          <div key={node.id} className="flex items-center gap-1 border-b border-slate-100 py-2 pr-2" style={{ paddingLeft: 12 + depth * 20 }}>
            {depth > 0 && <span className="text-slate-300">└</span>}
            {kind && <span className={`chip shrink-0 ${kind.className}`}>{kind.label}</span>}
            {editing === node.id ? (
              <input
                className="input py-1"
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={() => commit(node)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commit(node);
                  if (e.key === 'Escape') setEditing(null);
                }}
              />
            ) : (
              <button
                className="min-w-0 flex-1 truncate text-left text-sm"
                onClick={() => {
                  setEditing(node.id);
                  setDraft(node.name);
                }}
                title="タップして名前を変更"
              >
                {node.name}
                {countOf && <span className="ml-1 text-xs text-slate-400">({countOf(node.id)})</span>}
              </button>
            )}
            <div className="flex shrink-0 gap-1">
              <button className="btn btn-sm" onClick={() => onChange(moveNode(nodes, node.id, -1))} aria-label="上へ">↑</button>
              <button className="btn btn-sm" onClick={() => onChange(moveNode(nodes, node.id, 1))} aria-label="下へ">↓</button>
              <button className="btn btn-sm" onClick={() => add(node.id, kind?.childLabel ?? '子項目')}>
                ＋{kind?.childLabel ?? '子'}
              </button>
              <button className="btn btn-sm btn-danger" onClick={() => remove(node)} aria-label="削除">✕</button>
            </div>
          </div>
        );
      })}
      <div className="p-2">
        <button className="btn btn-sm w-full" onClick={() => add('', rootAddLabel)}>＋ {rootAddLabel}を追加</button>
      </div>
    </div>
  );
}
