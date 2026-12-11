import { Link, NavLink, useParams } from 'react-router-dom';
import { useStore } from '../store';
import type { Project } from '../types';

const STEPS = [
  { path: 'answer', label: '① 条件回答' },
  { path: 'adjust', label: '② 業務選定' },
  { path: 'list', label: '③ チェックリスト' },
];

/** プロジェクト配下の画面で共通の見出し＋ステップ切替。プロジェクトが無ければ null */
export function useProject(): Project | null {
  const { id } = useParams();
  const { projects } = useStore();
  return projects.find((p) => p.id === id) ?? null;
}

export function NotFound() {
  return (
    <div className="card p-6 text-center">
      <p className="mb-3">プロジェクトが見つかりません。</p>
      <Link className="btn" to="/">一覧へ戻る</Link>
    </div>
  );
}

export default function ProjectHeader({ project }: { project: Project }) {
  return (
    <div className="mb-4">
      <div className="mb-2 flex items-baseline gap-2">
        <Link to="/" className="text-sm text-blue-700">← 一覧</Link>
        <h2 className="truncate text-lg font-bold">{project.name}</h2>
      </div>
      <nav className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200 p-1 text-center text-xs sm:text-sm">
        {STEPS.map((s) => (
          <NavLink
            key={s.path}
            to={`/p/${project.id}/${s.path}`}
            className={({ isActive }) =>
              `rounded-lg px-1 py-2 ${isActive ? 'bg-white font-bold text-blue-700 shadow' : 'text-slate-600'}`
            }
          >
            {s.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
