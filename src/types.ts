/** ツリー構造のノード（グループタグ・個別タグ共通） */
export type TreeNode = {
  id: string;
  parentId: string; // ルートは ''
  name: string;
  sort: number;
};

/** グループタグ：業務をフェーズ別にまとめる分類（施工前確認など） */
export type Group = TreeNode;

/**
 * 個別タグ：絞り込み用のツリー。
 * ルート＝質問、質問の子＝選択肢、選択肢の子＝追加の質問（その選択肢を選んだ時だけ表示）…と交互に並ぶ。
 */
export type Tag = TreeNode;

/** 業務マスター */
export type Task = {
  id: string;
  groupId: string;
  title: string;
  description: string;
  tagIds: string[]; // 選択肢タグのID（空＝全案件に該当）
  sort: number;
};

export type Master = {
  groups: Group[];
  tags: Tag[];
  tasks: Task[];
};

export type Status = 'todo' | 'doing' | 'done' | 'na';

export const STATUSES: Status[] = ['todo', 'doing', 'done', 'na'];

export const STATUS_LABEL: Record<Status, string> = {
  todo: '未着手',
  doing: '対応中',
  done: '完了',
  na: '対象外',
};

/** プロジェクトのチェックリスト項目（作成時点のマスターをスナップショット） */
export type ChecklistItem = {
  taskId: string;
  groupId: string;
  groupPath: string;
  title: string;
  description: string;
  dueDate: string; // YYYY-MM-DD or ''
  status: Status;
  memo: string;
};

export type Project = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  answers: string[]; // 選択した選択肢タグのID
  items: ChecklistItem[];
};
