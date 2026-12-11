# 業務フローチェックリスト

質問に答えるだけで、プロジェクトに必要な業務だけを抜き出したチェックリストを作る Web アプリです。

## 起動

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 絞り込み・CSVのテスト
npm run build      # dist/ に静的ファイルを出力（GitHub Pages / Netlify 等にそのまま配置可）
```

## 画面

| 画面 | 内容 |
|---|---|
| プロジェクト一覧 | 作成・名称変更・削除、進捗表示 |
| ① 条件回答 | 個別タグの質問に答える。選んだ選択肢の下の追加質問だけが表示され、該当件数がリアルタイムで変わる |
| ② 業務選定 | 回答で一致した業務が選ばれた状態。チェックで追加・除外 |
| ③ チェックリスト | グループタグ（フェーズ）ごとに表示。完了・ステータス・期日・メモ、絞り込み、CSV入出力 |
| マスター | 業務・グループタグ・個別タグの編集、CSV入出力 |

## 絞り込みルール

- 個別タグはツリー：**質問 → 選択肢 → (追加の質問 → 選択肢 …)**
- 同じ質問内の選択肢は OR、異なる質問どうしは AND
- 業務にその質問のタグがなければ、その質問では絞り込まない（タグなし＝全案件共通）
- 親の選択肢が未選択の追加質問は非表示になり、そのタグを持つ業務は対象外

## マスターCSV（`public/master/`）

Excel・Googleスプレッドシートで編集できます。書き出しは BOM 付き UTF-8、取り込みは UTF-8 / Shift_JIS を自動判別します。

- `groups.csv` — `group_id,parent_id,name,sort`
- `tags.csv` — `tag_id,parent_id,name,sort`（深さ0,2,4…が質問、1,3…が選択肢）
- `tasks.csv` — `task_id,group_id,title,description,tags,sort`（tags は `空調;更新` のように「;」区切り、名前かID）

アプリ内で編集したマスターはブラウザに保存されます。初回起動時（またはマスター→CSV→「サンプルデータに戻す」）に `public/master/` の CSV が読み込まれます。

## 構成

```
src/
  types.ts            データ型
  store.tsx           状態管理（Repository 経由で保存）
  lib/filter.ts       絞り込みロジック
  lib/csv.ts          CSV 読み書き
  lib/storage.ts      保存先の抽象化（現在は localStorage）
  lib/tree.ts         ツリー操作
  pages/              各画面
  components/         共通部品
```

### 将来のログイン・サーバー保存対応

`lib/storage.ts` の `Repository` インターフェースを実装した API 版を作り、`store.tsx` の `repo` を差し替えれば、画面側を変えずにサーバー保存へ移行できます。
