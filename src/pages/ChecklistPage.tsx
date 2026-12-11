import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ProjectHeader, { NotFound, useProject } from '../components/ProjectHeader';
import { useStore } from '../store';
import { flattenTree, newId, subtreeHas } from '../lib/tree';
import { isOverdue, progressOf, todayStr } from '../lib/progress';
import { checklistToCsv, downloadText, parseChecklist, readFileText } from '../lib/csv';
import { STATUS_LABEL, STATUSES, type ChecklistItem, type Status } from '../types';

type Filter = 'all' | 'open' | 'overdue' | Status;

const STATUS_STYLE: Record<Status, string> = {
  todo: 'bg-slate-100 text-slate-700',
  doing: 'bg-amber-100 text-amber-800',
  done: 'bg-green-100 text-green-800',
  na: 'bg-slate-200 text-slate-500',
};

export default function ChecklistPage() {
  const project = useProject();
  const { master, updateProject } = useStore();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [openMemo, setOpenMemo] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);

  // グループの並び順はマスターのツリー順。マスターから消えたグループはスナップショットの名前で末尾に表示
  const sections = useMemo(() => {
    if (!project) return [];
    const flat = flattenTree(master.groups);
    const out: { key: string; name: string; depth: number; items: ChecklistItem[] }[] = flat.map(({ node, depth }) => ({
      key: node.id,
      name: node.name,
      depth,
      items: project.items.filter((i) => i.groupId === node.id),
    }));
    const known = new Set(flat.map((f) => f.node.id));
    const others = new Map<string, ChecklistItem[]>();
    for (const i of project.items.filter((i) => !known.has(i.groupId))) {
      const k = i.groupPath || 'その他';
      others.set(k, [...(others.get(k) ?? []), i]);
    }
    for (const [k, items] of others) out.push({ key: `x:${k}`, name: k, depth: 0, items });
    return out;
  }, [project, master.groups]);

  if (!project) return <NotFound />;

  const pr = progressOf(project.items);
  const today = todayStr();

  const patchItem = (taskId: string, patch: Partial<ChecklistItem>) =>
    updateProject(project.id, (p) => ({ items: p.items.map((i) => (i.taskId === taskId ? { ...i, ...patch } : i)) }));

  const removeItem = (it: ChecklistItem) => {
    if (!confirm(`「${it.title}」をチェックリストから外しますか？`)) return;
    updateProject(project.id, (p) => ({ items: p.items.filter((i) => i.taskId !== it.taskId) }));
  };

  const addCustom = () => {
    const title = prompt('追加する業務名（このプロジェクトのみ）');
    if (!title?.trim()) return;
    const g = flattenTree(master.groups)[0]?.node;
    const item: ChecklistItem = {
      taskId: newId('C'),
      groupId: g?.id ?? '',
      groupPath: g?.name ?? 'その他',
      title: title.trim(),
      description: '',
      dueDate: '',
      status: 'todo',
      memo: '',
    };
    updateProject(project.id, (p) => ({ items: [...p.items, item] }));
  };

  const visible = (i: ChecklistItem) => {
    if (query && !`${i.title} ${i.memo} ${i.description}`.includes(query)) return false;
    if (filter === 'all') return true;
    if (filter === 'open') return i.status === 'todo' || i.status === 'doing';
    if (filter === 'overdue') return isOverdue(i, today);
    return i.status === filter;
  };

  const exportCsv = () => downloadText(`${project.name}_チェックリスト.csv`, checklistToCsv(project.items));
  const importCsv = async (f: File) => {
    const items = parseChecklist(await readFileText(f), master.groups);
    if (!items.length) return alert('読み込める行がありませんでした');
    if (confirm(`${items.length}件で現在のチェックリストを置き換えますか？`)) updateProject(project.id, { items });
  };

  if (project.items.length === 0)
    return (
      <div>
        <ProjectHeader project={project} />
        <div className="card p-6 text-center text-sm">
          <p className="mb-3">チェックリストがまだありません。</p>
          <Link className="btn btn-primary" to={`/p/${project.id}/answer`}>条件回答から始める</Link>
        </div>
      </div>
    );

  const filters: [Filter, string][] = [
    ['all', 'すべて'],
    ['open', '未完了'],
    ['overdue', `期限切れ${pr.overdue ? `(${pr.overdue})` : ''}`],
    ...STATUSES.map((s) => [s, STATUS_LABEL[s]] as [Filter, string]),
  ];

  return (
    <div>
      <ProjectHeader project={project} />

      <div className="card mb-3 p-4">
        <div className="mb-2 flex items-baseline justify-between text-sm">
          <span>
            進捗 <b className="text-xl">{pr.rate}%</b>
          </span>
          <span className="text-slate-500">
            {pr.done} / {pr.total} 完了（対象外を除く）
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded bg-slate-200">
          <div className="h-full bg-green-500 transition-all" style={{ width: `${pr.rate}%` }} />
        </div>
      </div>

      <div className="sticky top-12 z-10 -mx-3 mb-3 space-y-2 bg-slate-50/95 px-3 py-2 backdrop-blur sm:-mx-4 sm:px-4">
        <div className="flex gap-1 overflow-x-auto pb-1">
          {filters.map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs ${
                filter === k ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <input className="input" placeholder="業務名・メモで検索" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      <div className="space-y-3">
        {(() => {
          const visibleBy = sections.map((s) => s.items.filter(visible));
          let hideDepth = Infinity; // 折りたたんだグループの配下を隠す
          return sections.map((s, i) => {
          if (s.depth > hideDepth) return null;
          hideDepth = Infinity;
          if (!subtreeHas(sections, visibleBy, i)) return null;
          const items = visibleBy[i];
          // 配下（子グループ含む）の件数
          const sub: ChecklistItem[] = [];
          for (let j = i; j < sections.length && (j === i || sections[j].depth > s.depth); j++) sub.push(...sections[j].items);
          const done = sub.filter((x) => x.status === 'done').length;
          const isCollapsed = collapsed.has(s.key);
          if (isCollapsed) hideDepth = s.depth;
          const header = (
            <button
              className={`flex w-full items-center gap-2 px-4 py-2 text-left font-bold ${
                items.length ? (s.depth ? 'bg-slate-50 text-sm' : 'bg-slate-100') : 'rounded-lg border-l-4 border-blue-600 bg-white'
              }`}
              onClick={() => {
                const n = new Set(collapsed);
                if (n.has(s.key)) n.delete(s.key);
                else n.add(s.key);
                setCollapsed(n);
              }}
            >
              <span className="w-4 text-slate-400">{isCollapsed ? '▸' : '▾'}</span>
              <span className="flex-1">{s.name}</span>
              <span className="text-xs font-normal text-slate-500">{done}/{sub.length}</span>
            </button>
          );
          // 直下に業務がない親グループは見出しのみ
          if (!items.length) return <div key={s.key} className={s.depth ? 'ml-3' : ''}>{header}</div>;
          return (
            <section key={s.key} className={`card overflow-hidden ${s.depth ? 'ml-3' : ''}`}>
              {header}
              {!isCollapsed &&
                items.map((it) => {
                  const overdue = isOverdue(it, today);
                  return (
                    <div key={it.taskId} className={`border-t border-slate-100 px-4 py-3 ${it.status === 'na' ? 'opacity-50' : ''}`}>
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          className="mt-0.5 size-6 shrink-0 accent-green-600"
                          checked={it.status === 'done'}
                          onChange={(e) => patchItem(it.taskId, { status: e.target.checked ? 'done' : 'todo' })}
                          aria-label="完了"
                        />
                        <div className="min-w-0 flex-1">
                          <div className={`text-sm font-medium ${it.status === 'done' ? 'text-slate-400 line-through' : ''}`}>
                            {it.title}
                          </div>
                          {it.description && <div className="mt-0.5 text-xs text-slate-500">{it.description}</div>}
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <select
                              className={`rounded-lg border-0 px-2 py-1 text-xs font-medium ${STATUS_STYLE[it.status]}`}
                              value={it.status}
                              onChange={(e) => patchItem(it.taskId, { status: e.target.value as Status })}
                            >
                              {STATUSES.map((st) => (
                                <option key={st} value={st}>{STATUS_LABEL[st]}</option>
                              ))}
                            </select>
                            <label className={`flex items-center gap-1 text-xs ${overdue ? 'font-bold text-red-600' : 'text-slate-500'}`}>
                              期日
                              <input
                                type="date"
                                className={`rounded border px-1 py-0.5 text-xs ${overdue ? 'border-red-400 bg-red-50' : 'border-slate-300'}`}
                                value={it.dueDate}
                                onChange={(e) => patchItem(it.taskId, { dueDate: e.target.value })}
                              />
                              {overdue && '期限切れ'}
                            </label>
                            <button
                              className="text-xs text-blue-700"
                              onClick={() => setOpenMemo(openMemo === it.taskId ? null : it.taskId)}
                            >
                              メモ{it.memo ? '（あり）' : ''}
                            </button>
                            <button className="ml-auto text-xs text-slate-400 hover:text-red-600" onClick={() => removeItem(it)}>
                              外す
                            </button>
                          </div>
                          {openMemo === it.taskId ? (
                            <textarea
                              className="input mt-2"
                              rows={3}
                              autoFocus
                              value={it.memo}
                              onChange={(e) => patchItem(it.taskId, { memo: e.target.value })}
                            />
                          ) : (
                            it.memo && <p className="mt-1 whitespace-pre-wrap text-xs text-slate-600">📝 {it.memo}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
            </section>
          );
          });
        })()}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button className="btn" onClick={addCustom}>＋ 独自の業務を追加</button>
        <Link className="btn" to={`/p/${project.id}/adjust`}>業務を追加・除外</Link>
        <span className="flex-1" />
        <button className="btn" onClick={exportCsv}>CSV書き出し</button>
        <button className="btn" onClick={() => fileRef.current?.click()}>CSV取り込み</button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) importCsv(f);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}
