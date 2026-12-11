import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import ProjectHeader, { NotFound, useProject } from '../components/ProjectHeader';
import BottomBar from '../components/BottomBar';
import { useStore } from '../store';
import { computeAnswerState, matchTask } from '../lib/filter';
import { childrenOf } from '../lib/tree';
import type { Tag } from '../types';

export default function AnswerPage() {
  const project = useProject();
  const { master, updateProject } = useStore();
  const navigate = useNavigate();

  const selected = useMemo(() => new Set(project?.answers ?? []), [project?.answers]);
  const state = useMemo(() => computeAnswerState(master.tags, selected), [master.tags, selected]);
  const matchCount = useMemo(
    () => master.tasks.filter((t) => matchTask(t, master.tags, state)).length,
    [master.tasks, master.tags, state],
  );

  if (!project) return <NotFound />;

  const toggle = (optId: string) => {
    const next = new Set(selected);
    if (next.has(optId)) next.delete(optId);
    else next.add(optId);
    updateProject(project.id, { answers: [...next] });
  };

  const roots = childrenOf(master.tags, '');
  const unanswered = [...state.visibleQuestions].filter(
    (q) => !childrenOf(master.tags, q).some((o) => state.effectiveSelected.has(o.id)),
  ).length;

  // 再マウントを避けるためコンポーネントではなく描画関数にしている
  const renderQuestion = (q: Tag, depth: number): React.ReactNode => {
    const opts = childrenOf(master.tags, q.id);
    const answered = opts.some((o) => state.effectiveSelected.has(o.id));
    return (
      <div key={q.id} className={depth === 0 ? 'card p-4' : 'mt-3 rounded-lg border-l-4 border-blue-300 bg-blue-50/60 p-3'}>
        <div className="mb-2 flex items-center gap-2">
          <span className="font-bold">{q.name}</span>
          {answered ? (
            <span className="chip bg-green-100 text-green-700">回答済</span>
          ) : (
            <span className="chip bg-amber-100 text-amber-700">未回答</span>
          )}
          <span className="text-xs text-slate-400">複数選択可</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {opts.map((o) => {
            const on = selected.has(o.id);
            return (
              <label
                key={o.id}
                className={`flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                  on ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white'
                }`}
              >
                <input type="checkbox" className="size-4" checked={on} onChange={() => toggle(o.id)} />
                {o.name}
              </label>
            );
          })}
        </div>
        {/* 選択した選択肢の下にある追加質問だけを表示 */}
        {opts
          .filter((o) => selected.has(o.id))
          .flatMap((o) => childrenOf(master.tags, o.id).map((sub) => (
            <div key={sub.id}>
              <div className="mt-3 text-xs text-blue-700">「{o.name}」を選んだので追加の質問</div>
              {renderQuestion(sub, depth + 1)}
            </div>
          )))}
      </div>
    );
  };

  return (
    <div>
      <ProjectHeader project={project} />
      <p className="mb-3 text-sm text-slate-600">
        当てはまる項目にチェックしてください。チェック内容に応じて追加の質問が表示され、該当する業務が絞り込まれます。
      </p>
      {roots.length === 0 && <p className="card p-4 text-sm">個別タグがありません。マスター画面で登録してください。</p>}
      <div className="space-y-3">
        {roots.map((q) => renderQuestion(q, 0))}
      </div>
      <div className="mt-4 text-right">
        <button
          className="btn btn-sm"
          onClick={() => confirm('回答をすべてクリアしますか？') && updateProject(project.id, { answers: [] })}
        >
          回答をクリア
        </button>
      </div>

      <BottomBar>
        <div className="flex-1 text-sm">
          <div>
            該当業務 <b className="text-lg text-blue-700">{matchCount}</b> / {master.tasks.length} 件
          </div>
          {unanswered > 0 && <div className="text-xs text-amber-600">未回答の質問 {unanswered} 件</div>}
        </div>
        <button className="btn btn-primary" onClick={() => navigate(`/p/${project.id}/adjust`)}>
          業務選定へ →
        </button>
      </BottomBar>
    </div>
  );
}
