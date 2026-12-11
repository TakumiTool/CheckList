import type { Master, Project } from '../types';
import { parseGroups, parseTags, parseTasks } from './csv';

/**
 * 保存先の抽象化。
 * 現在はブラウザ（localStorage）に保存。将来ログイン＋サーバー保存に移行する際は
 * この interface を実装した ApiRepository を作り、store.tsx で差し替えるだけでよい。
 */
export interface Repository {
  loadMaster(): Promise<Master | null>;
  saveMaster(master: Master): Promise<void>;
  loadProjects(): Promise<Project[]>;
  saveProjects(projects: Project[]): Promise<void>;
}

const KEY_MASTER = 'checklist.master.v1';
const KEY_PROJECTS = 'checklist.projects.v1';

export class LocalStorageRepository implements Repository {
  async loadMaster() {
    const s = localStorage.getItem(KEY_MASTER);
    return s ? (JSON.parse(s) as Master) : null;
  }
  async saveMaster(master: Master) {
    localStorage.setItem(KEY_MASTER, JSON.stringify(master));
  }
  async loadProjects() {
    const s = localStorage.getItem(KEY_PROJECTS);
    return s ? (JSON.parse(s) as Project[]) : [];
  }
  async saveProjects(projects: Project[]) {
    localStorage.setItem(KEY_PROJECTS, JSON.stringify(projects));
  }
}

/** 同梱のサンプルマスター（public/master/*.csv）を読み込む */
export async function loadBundledMaster(): Promise<Master> {
  const base = import.meta.env.BASE_URL;
  const get = (f: string) => fetch(`${base}master/${f}`).then((r) => r.text());
  const [g, t, k] = await Promise.all([get('groups.csv'), get('tags.csv'), get('tasks.csv')]);
  const groups = parseGroups(g);
  const tags = parseTags(t);
  const { tasks } = parseTasks(k, groups, tags);
  return { groups, tags, tasks };
}
