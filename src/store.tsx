import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ChecklistItem, Master, Project, Task } from './types';
import { LocalStorageRepository, loadBundledMaster, type Repository } from './lib/storage';
import { newId, pathName } from './lib/tree';

type Store = {
  ready: boolean;
  master: Master;
  projects: Project[];
  setMaster: (m: Master) => void;
  resetMaster: () => Promise<void>;
  createProject: (name: string) => Project;
  updateProject: (id: string, patch: Partial<Project> | ((p: Project) => Partial<Project>)) => void;
  deleteProject: (id: string) => void;
};

const Ctx = createContext<Store | null>(null);

// 将来ログイン対応する際はここを ApiRepository に差し替える
const repo: Repository = new LocalStorageRepository();

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [master, setMasterState] = useState<Master>({ groups: [], tags: [], tasks: [] });
  const [projects, setProjects] = useState<Project[]>([]);
  const loaded = useRef(false);

  useEffect(() => {
    (async () => {
      const m = (await repo.loadMaster()) ?? (await loadBundledMaster());
      setMasterState(m);
      setProjects(await repo.loadProjects());
      loaded.current = true;
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (loaded.current) repo.saveMaster(master);
  }, [master]);
  useEffect(() => {
    if (loaded.current) repo.saveProjects(projects);
  }, [projects]);

  const resetMaster = useCallback(async () => {
    setMasterState(await loadBundledMaster());
  }, []);

  const createProject = useCallback((name: string) => {
    const now = new Date().toISOString();
    const p: Project = { id: newId('P'), name, createdAt: now, updatedAt: now, answers: [], items: [] };
    setProjects((ps) => [p, ...ps]);
    return p;
  }, []);

  const updateProject = useCallback<Store['updateProject']>((id, patch) => {
    setProjects((ps) =>
      ps.map((p) =>
        p.id === id
          ? { ...p, ...(typeof patch === 'function' ? patch(p) : patch), updatedAt: new Date().toISOString() }
          : p,
      ),
    );
  }, []);

  const deleteProject = useCallback((id: string) => setProjects((ps) => ps.filter((p) => p.id !== id)), []);

  const value = useMemo(
    () => ({ ready, master, projects, setMaster: setMasterState, resetMaster, createProject, updateProject, deleteProject }),
    [ready, master, projects, resetMaster, createProject, updateProject, deleteProject],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('AppProvider missing');
  return s;
}

/**
 * 選択された業務からチェックリスト項目を作り直す。
 * 既存項目の期日・ステータス・メモは引き継ぐ。マスターにない独自項目は残す。
 */
export function syncItems(current: ChecklistItem[], selected: Task[], master: Master): ChecklistItem[] {
  const existing = new Map(current.map((i) => [i.taskId, i]));
  const masterIds = new Set(master.tasks.map((t) => t.id));
  const fromMaster = selected.map<ChecklistItem>((t) => {
    const prev = existing.get(t.id);
    return {
      taskId: t.id,
      groupId: t.groupId,
      groupPath: pathName(master.groups, t.groupId),
      title: t.title,
      description: t.description,
      dueDate: prev?.dueDate ?? '',
      status: prev?.status ?? 'todo',
      memo: prev?.memo ?? '',
    };
  });
  const custom = current.filter((i) => !masterIds.has(i.taskId));
  return [...fromMaster, ...custom];
}
