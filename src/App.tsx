import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import { AppProvider, useStore } from './store';
import HomePage from './pages/HomePage';
import AnswerPage from './pages/AnswerPage';
import AdjustPage from './pages/AdjustPage';
import ChecklistPage from './pages/ChecklistPage';
import MasterPage from './pages/MasterPage';

function Shell() {
  const { ready } = useStore();
  const nav = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-1.5 text-sm ${isActive ? 'bg-white/20 font-bold' : 'opacity-80 hover:opacity-100'}`;
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 bg-blue-700 text-white shadow">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-2">
          <h1 className="mr-auto text-base font-bold">業務チェックリスト</h1>
          <NavLink to="/" end className={nav}>プロジェクト</NavLink>
          <NavLink to="/master" className={nav}>マスター</NavLink>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-3 pb-28 pt-4 sm:px-4">
        {!ready ? (
          <p className="p-8 text-center text-slate-500">読み込み中…</p>
        ) : (
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/master" element={<MasterPage />} />
            <Route path="/p/:id/answer" element={<AnswerPage />} />
            <Route path="/p/:id/adjust" element={<AdjustPage />} />
            <Route path="/p/:id/list" element={<ChecklistPage />} />
          </Routes>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
    </AppProvider>
  );
}
