import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { progressOf } from '../lib/progress';

export default function HomePage() {
  const { projects, createProject, deleteProject, updateProject } = useStore();
  const [name, setName] = useState('');
  const navigate = useNavigate();

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const p = createProject(name.trim());
    setName('');
    navigate(`/p/${p.id}/answer`);
  };

  return (
    <div className="space-y-4">
      <form onSubmit={create} className="card space-y-2 p-4">
        <label className="block text-sm font-bold">新しいプロジェクト</label>
        <div className="flex gap-2">
          <input
            className="input"
            placeholder="例：○○ビル 空調更新工事"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="btn btn-primary shrink-0" disabled={!name.trim()}>作成</button>
        </div>
        <p className="text-xs text-slate-500">作成後、質問に答えると必要な業務だけのチェックリストができあがります。</p>
      </form>

      {projects.length === 0 && <p className="py-8 text-center text-sm text-slate-500">プロジェクトはまだありません</p>}

      <ul className="space-y-2">
        {projects.map((p) => {
          const pr = progressOf(p.items);
          return (
            <li key={p.id} className="card p-4">
              <div className="flex items-start gap-2">
                <Link to={`/p/${p.id}/${p.items.length ? 'list' : 'answer'}`} className="min-w-0 flex-1">
                  <div className="truncate font-bold text-blue-800">{p.name}</div>
                  <div className="mt-1 text-xs text-slate-500">
                    {p.items.length ? `${pr.done} / ${pr.total} 完了` : '条件未回答'}
                    {pr.overdue > 0 && <span className="ml-2 text-red-600">期限切れ {pr.overdue}件</span>}
                    <span className="ml-2">更新 {new Date(p.updatedAt).toLocaleDateString('ja-JP')}</span>
                  </div>
                  {p.items.length > 0 && (
                    <div className="mt-2 h-1.5 overflow-hidden rounded bg-slate-200">
                      <div className="h-full bg-green-500" style={{ width: `${pr.rate}%` }} />
                    </div>
                  )}
                </Link>
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    const n = prompt('プロジェクト名', p.name);
                    if (n?.trim()) updateProject(p.id, { name: n.trim() });
                  }}
                >
                  名称変更
                </button>
                <button
                  className="btn btn-sm btn-danger"
                  onClick={() => confirm(`「${p.name}」を削除しますか？`) && deleteProject(p.id)}
                >
                  削除
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-center text-xs text-slate-400">データはこの端末のブラウザに保存されます。</p>
    </div>
  );
}
