import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ProjectHeader, { NotFound, useProject } from '../components/ProjectHeader';
import BottomBar from '../components/BottomBar';
import { syncItems, useStore } from '../store';
import { computeAnswerState, matchTask } from '../lib/filter';
import { flattenTree, subtreeHas } from '../lib/tree';
import type { Task } from '../types';

export default function AdjustPage() {
  const project = useProject();
  const { master, updateProject } = useStore();
  const navigate = useNavigate();

  const matched = useMemo(() => {
    const st = computeAnswerState(master.tags, project?.answers ?? []);
    return new Set(master.tasks.filter((t) => matchTask(t, master.tags, st)).map((t) => t.id));
  }, [master, project?.answers]);

  // 既にチェックリストがあればその内容、なければ回答結果を初期選択にする
  const [selected, setSelected] = useState<Set<string>>(() =>
    project?.items.length ? new Set(project.items.map((i) => i.taskId)) : new Set(matched),
  );
  const [showAll, setShowAll] = useState(false);

  const tagName = useMemo(() => new Map(master.tags.map((t) => [t.id, t.name])), [master.tags]);

  const sections = useMemo(() => {
    const groups = flattenTree(master.groups);
    const known = new Set(groups.map((g) => g.node.id));
    const list = groups.map(({ node, depth }) => ({
      id: node.id,
      name: node.name,
      depth,
      tasks: master.tasks.filter((t) => t.groupId === node.id).sort((a, b) => a.sort - b.sort),
    }));
    const orphan = master.tasks.filter((t) => !known.has(t.groupId));
    if (orphan.length) list.push({ id: '', name: '未分類', depth: 0, tasks: orphan });
    return list;
  }, [master]);

  if (!project) return <NotFound />;

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const addedManually = [...selected].filter((id) => !matched.has(id) && master.tasks.some((t) => t.id === id)).length;
  const removedManually = [...matched].filter((id) => !selected.has(id)).length;

  const save = () => {
    const tasks = master.tasks.filter((t) => selected.has(t.id));
    updateProject(project.id, (p) => ({ items: syncItems(p.items, tasks, master) }));
    navigate(`/p/${project.id}/list`);
  };

  const row = (t: Task) => {
    const on = selected.has(t.id);
    const isMatch = matched.has(t.id);
    if (!showAll && !isMatch && !on) return null;
    return (
      <label
        key={t.id}
        className={`flex cursor-pointer items-start gap-3 border-t border-slate-100 px-4 py-3 ${on ? '' : 'bg-slate-50 text-slate-400'}`}
      >
        <input type="checkbox" className="mt-1 size-5 shrink-0" checked={on} onChange={() => toggle(t.id)} />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium">{t.title}</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {isMatch ? (
              <span className="chip bg-green-100 text-green-700">条件一致</span>
            ) : (
              <span className="chip bg-slate-200 text-slate-600">条件外</span>
            )}
            {t.tagIds.length === 0 && <span className="chip bg-slate-100 text-slate-500">全案件共通</span>}
            {t.tagIds.map((id) => (
              <span key={id} className="chip bg-blue-50 text-blue-700">{tagName.get(id) ?? id}</span>
            ))}
          </div>
        </div>
      </label>
    );
  };

  return (
    <div>
      <ProjectHeader project={project} />
      <div className="card mb-3 space-y-2 p-3 text-sm">
        <p className="text-slate-600">回答に一致した業務が選ばれています。チェックを外すと除外、条件外の業務も追加できます。</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2">
            <input type="checkbox" className="size-4" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
            条件外の業務も表示
          </label>
          <span className="ml-auto text-xs text-slate-500">
            手動追加 {addedManually} / 手動除外 {removedManually}
          </span>
          <button className="btn btn-sm" onClick={() => setSelected(new Set(matched))}>
            回答結果で選び直す
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {(() => {
          const rowsBy = sections.map((s) => s.tasks.map(row).filter(Boolean));
          return sections.map((s, i) => {
            const rows = rowsBy[i];
            if (rows.length)
              return (
                <section key={s.id || '_'} className={`card overflow-hidden ${s.depth ? 'ml-3' : ''}`}>
                  <h3 className={`px-4 py-2 font-bold ${s.depth ? 'bg-slate-50 text-sm' : 'bg-slate-100'}`}>{s.name}</h3>
                  {rows}
                </section>
              );
            // 直下に業務がない親グループは見出しだけ表示
            if (s.depth === 0)
              return (
                <h3 key={s.id || '_'} className="border-l-4 border-blue-600 pl-2 pt-2 font-bold">
                  {s.name}
                  {!subtreeHas(sections, rowsBy, i) && <span className="ml-2 text-xs font-normal text-slate-400">該当なし</span>}
                </h3>
              );
            return null;
          });
        })()}
      </div>

      <BottomBar>
        <div className="flex-1 text-sm">
          選択 <b className="text-lg text-blue-700">{master.tasks.filter((t) => selected.has(t.id)).length}</b> 件
        </div>
        <button className="btn btn-primary" onClick={save}>
          チェックリストを作成 →
        </button>
      </BottomBar>
    </div>
  );
}
