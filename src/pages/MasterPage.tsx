import { useMemo, useRef, useState } from 'react';
import { useStore } from '../store';
import TreeEditor from '../components/TreeEditor';
import TaskForm from '../components/TaskForm';
import { flattenTree, newId, pathName } from '../lib/tree';
import {
  downloadText,
  groupsToCsv,
  parseGroups,
  parseTags,
  parseTasks,
  readFileText,
  tagsToCsv,
  tasksToCsv,
} from '../lib/csv';
import type { Task } from '../types';

type Tab = 'tasks' | 'groups' | 'tags' | 'csv';

export default function MasterPage() {
  const { master, setMaster, resetMaster } = useStore();
  const [tab, setTab] = useState<Tab>('tasks');

  const tabs: [Tab, string][] = [
    ['tasks', `業務 (${master.tasks.length})`],
    ['groups', 'グループタグ'],
    ['tags', '個別タグ'],
    ['csv', 'CSV'],
  ];

  return (
    <div>
      <h2 className="mb-3 text-lg font-bold">マスターデータ</h2>
      <nav className="mb-4 grid grid-cols-4 gap-1 rounded-xl bg-slate-200 p-1 text-center text-xs sm:text-sm">
        {tabs.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`rounded-lg px-1 py-2 ${tab === k ? 'bg-white font-bold text-blue-700 shadow' : 'text-slate-600'}`}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === 'tasks' && <TasksTab />}

      {tab === 'groups' && (
        <>
          <p className="mb-2 text-sm text-slate-600">業務をフェーズ別にまとめる分類です。チェックリストの見出しになります。名前をタップで変更。</p>
          <TreeEditor
            nodes={master.groups}
            idPrefix="G"
            rootAddLabel="グループ"
            countOf={(id) => master.tasks.filter((t) => t.groupId === id).length}
            onChange={(groups, removed) =>
              setMaster({
                ...master,
                groups,
                tasks: removed ? master.tasks.map((t) => (removed.has(t.groupId) ? { ...t, groupId: '' } : t)) : master.tasks,
              })
            }
          />
        </>
      )}

      {tab === 'tags' && (
        <>
          <p className="mb-2 text-sm text-slate-600">
            <b>質問</b>の下に<b>選択肢</b>を作ります。選択肢の下に質問を作ると、その選択肢を選んだ時だけ表示される追加質問になります。
          </p>
          <TreeEditor
            nodes={master.tags}
            idPrefix="T"
            rootAddLabel="質問"
            kindOf={(d) =>
              d % 2 === 0
                ? { label: '質問', className: 'bg-purple-100 text-purple-700', childLabel: '選択肢' }
                : { label: '選択肢', className: 'bg-blue-100 text-blue-700', childLabel: '質問' }
            }
            countOf={(id) => master.tasks.filter((t) => t.tagIds.includes(id)).length}
            onChange={(tags, removed) =>
              setMaster({
                ...master,
                tags,
                tasks: removed
                  ? master.tasks.map((t) => ({ ...t, tagIds: t.tagIds.filter((x) => !removed.has(x)) }))
                  : master.tasks,
              })
            }
          />
        </>
      )}

      {tab === 'csv' && <CsvTab onReset={resetMaster} />}
    </div>
  );
}

function TasksTab() {
  const { master, setMaster } = useStore();
  const [groupFilter, setGroupFilter] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<{ task: Task; isNew: boolean } | null>(null);
  const tagName = useMemo(() => new Map(master.tags.map((t) => [t.id, t.name])), [master.tags]);
  const groupOrder = useMemo(
    () => new Map(flattenTree(master.groups).map(({ node }, i) => [node.id, i])),
    [master.groups],
  );

  const list = master.tasks
    .filter((t) => !groupFilter || t.groupId === groupFilter)
    .filter((t) => !query || `${t.title} ${t.description}`.includes(query))
    .sort((a, b) => (groupOrder.get(a.groupId) ?? 999) - (groupOrder.get(b.groupId) ?? 999) || a.sort - b.sort);

  const save = (t: Task) => {
    const exists = master.tasks.some((x) => x.id === t.id);
    setMaster({ ...master, tasks: exists ? master.tasks.map((x) => (x.id === t.id ? t : x)) : [...master.tasks, t] });
    setEditing(null);
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        <select className="input w-auto flex-1" value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)}>
          <option value="">すべてのグループ</option>
          {flattenTree(master.groups).map(({ node, depth }) => (
            <option key={node.id} value={node.id}>
              {'　'.repeat(depth)}
              {node.name}
            </option>
          ))}
        </select>
        <input className="input flex-1" placeholder="検索" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button
          className="btn btn-primary"
          onClick={() =>
            setEditing({
              isNew: true,
              task: {
                id: newId('K'),
                groupId: groupFilter,
                title: '',
                description: '',
                tagIds: [],
                sort: master.tasks.length + 1,
              },
            })
          }
        >
          ＋ 業務を追加
        </button>
      </div>
      <ul className="card divide-y divide-slate-100 overflow-hidden">
        {list.map((t) => (
          <li key={t.id}>
            <button className="w-full px-4 py-3 text-left hover:bg-slate-50" onClick={() => setEditing({ task: t, isNew: false })}>
              <div className="text-xs text-slate-500">{t.groupId ? pathName(master.groups, t.groupId) : '未分類'}</div>
              <div className="text-sm font-medium">{t.title}</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {t.tagIds.length === 0 && <span className="chip bg-slate-100 text-slate-500">全案件共通</span>}
                {t.tagIds.map((id) => (
                  <span key={id} className="chip bg-blue-50 text-blue-700">{tagName.get(id) ?? id}</span>
                ))}
              </div>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="p-4 text-center text-sm text-slate-400">該当する業務がありません</li>}
      </ul>
      {editing && (
        <TaskForm
          master={master}
          task={editing.task}
          isNew={editing.isNew}
          onSave={save}
          onDelete={() => {
            setMaster({ ...master, tasks: master.tasks.filter((x) => x.id !== editing.task.id) });
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function CsvTab({ onReset }: { onReset: () => Promise<void> }) {
  const { master, setMaster } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<'groups' | 'tags' | 'tasks'>('tasks');
  const [log, setLog] = useState<string[]>([]);

  const pickFile = (t: typeof target) => {
    setTarget(t);
    fileRef.current?.click();
  };

  const onFile = async (f: File) => {
    const text = await readFileText(f);
    if (target === 'groups') {
      const groups = parseGroups(text);
      if (!confirm(`グループタグ ${groups.length}件で置き換えますか？`)) return;
      setMaster({ ...master, groups });
      setLog([`グループタグを ${groups.length}件 読み込みました`]);
    } else if (target === 'tags') {
      const tags = parseTags(text);
      if (!confirm(`個別タグ ${tags.length}件で置き換えますか？`)) return;
      const ids = new Set(tags.map((t) => t.id));
      setMaster({ ...master, tags, tasks: master.tasks.map((t) => ({ ...t, tagIds: t.tagIds.filter((x) => ids.has(x)) })) });
      setLog([`個別タグを ${tags.length}件 読み込みました`]);
    } else {
      const { tasks, warnings } = parseTasks(text, master.groups, master.tags);
      if (!confirm(`業務 ${tasks.length}件で置き換えますか？${warnings.length ? `\n（警告 ${warnings.length}件）` : ''}`)) return;
      setMaster({ ...master, tasks });
      setLog([`業務を ${tasks.length}件 読み込みました`, ...warnings]);
    }
  };

  const files = [
    { key: 'groups' as const, name: 'groups.csv', label: 'グループタグ', csv: () => groupsToCsv(master.groups) },
    { key: 'tags' as const, name: 'tags.csv', label: '個別タグ', csv: () => tagsToCsv(master.tags) },
    { key: 'tasks' as const, name: 'tasks.csv', label: '業務', csv: () => tasksToCsv(master) },
  ];

  return (
    <div className="space-y-3">
      <div className="card space-y-1 p-4 text-sm text-slate-600">
        <p>書き出したCSVはExcelやGoogleスプレッドシートで編集して、また取り込めます。</p>
        <p>取り込みは <b>グループタグ → 個別タグ → 業務</b> の順に行ってください（業務は前の2つを参照します）。</p>
        <p>業務CSVの tags 列は「;」区切りで、選択肢の名前かIDを書きます（例：<code>空調;更新</code>）。</p>
      </div>
      {files.map((f) => (
        <div key={f.key} className="card flex items-center gap-2 p-3">
          <div className="flex-1">
            <div className="font-medium">{f.label}</div>
            <div className="text-xs text-slate-500">{f.name}</div>
          </div>
          <button className="btn btn-sm" onClick={() => downloadText(f.name, f.csv())}>書き出し</button>
          <button className="btn btn-sm" onClick={() => pickFile(f.key)}>取り込み</button>
        </div>
      ))}
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = '';
        }}
      />
      {log.length > 0 && (
        <div className="card p-3 text-xs">
          {log.map((l, i) => (
            <div key={i} className={i === 0 ? 'font-bold text-green-700' : 'text-amber-700'}>{l}</div>
          ))}
        </div>
      )}
      <div className="pt-4 text-right">
        <button
          className="btn btn-sm btn-danger"
          onClick={() => confirm('マスターデータを初期サンプルに戻しますか？（編集内容は失われます）') && onReset()}
        >
          サンプルデータに戻す
        </button>
      </div>
    </div>
  );
}
