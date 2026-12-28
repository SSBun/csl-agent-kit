<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="スキルとワークフローをつなぐ C 字型の CSL Agent Kit ロゴ">

# CSL Agent Kit

*コードのすべての行を自分で書くことはなくなっても、自分のプロジェクトで何が起きているのかは把握しておきたい。*

**Pi のセッションをまたいでタスクの進み具合を把握できます。**

Pi でタスク管理、サブエージェントの連携、レビュー、メモリ、ルール、セッション監視を利用できます。

[![npm バージョン](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 以降](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![ライセンス MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](https://pi.dev/)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[クイックスタート](#クイックスタート) · [スキル一覧](#スキル一覧) · [設定ガイド](../../../docs/guide.md) · [問題を報告](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · [简体中文](../zh-CN/README.md) · [繁體中文](../zh-TW/README.md) · **日本語** · [한국어](../ko/README.md) · [Deutsch](../de/README.md) · [Français](../fr/README.md) · [Español](../es/README.md) · [Português (Brasil)](../pt-BR/README.md) · [Русский](../ru/README.md)

</div>

## 3 件のタスクのうち、あなたの判断を待っているのはどれ？

昨日、JSON 出力を維持すると決めました。今日、新しい Pi セッションで `/tasks` を開くと、2 件がブロックされています。判断が必要なのは 1 件だけです。

| サンプル | 状態 | 次の操作 |
| --- | --- | --- |
| `api-fields` | 保留中 | CSV の列順を `id,name` と `name,id` から選びます。 |
| `csv-export` | 保留中 | 列順の決定を待ち、JSON に関する決定を確認します。 |
| `fix-label` | 進行中 | 誤字の修正は独立して進められます。 |

[モデルを呼び出さずに再現（中国語）](../../three-tasks.md) · [ソースから導入（英語）](../../release-candidate.md)

<details>
<summary>プロンプト例と CLI ヘルプ</summary>


```text
task を使って、この変更の実装計画を作ってください。製品コードの変更はまだ行わないでください。
task で現在の変更をレビューし、ファイルを編集せずに問題点を報告してください。
agent-rules でこのプロジェクトに適用されるルールを一覧表示してください。
```

これはプロンプトの例です。回答はホストとモデルが生成します。以下の CLI ヘルプ出力では、色と更新通知を省略しています。

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]

Run "csl-agent-kit install --help" for details.
```

</details>

## クイックスタート

このガイドはソース版向けです。`npm view @ssbun/csl-agent-kit version` で確認してください。npm 5.0.0 には Guard、Memory、Settings、Subagent 拡張が含まれません。[導入手順（英語）](../../release-candidate.md)

Memory は既定で有効です。対応する macOS と Linux では、インストール時またはプロジェクトの初回セッションで約 639 MB のモデルをダウンロードする場合があります。記録はローカルに平文で保存され、表示された会話や検証資料が設定先のモデル提供者に送られる場合があります。インストール時と Pi 起動時の両方で `CSL_MEMORY_ENABLED=0` を設定すると記憶機能を、`CSL_MEMORY_EMBEDDING=0` では埋め込みのみを無効にできます。追加のモデル呼び出しは有料の場合があります。

CSV 出力の計画だけを作り、JSON を維持する決定を記録するよう Pi に依頼します。同じプロジェクトの新しいセッションで `/tasks` を開き、進捗と決定を確認します。

先に Pi をインストールしてください。CLI には Node.js 18 以上が必要です。

### ソース版で試す

[2 セッションのガイド（英語）](../../release-candidate.md)に従い、Memory を無効にしてローカルのソースから導入します。

### npm 公開版

インストール内容をプレビューします。`--dry-run` を指定しても `npx` がパッケージをダウンロードし、インストールスクリプトを実行する場合があります。

```bash
npx @ssbun/csl-agent-kit install --dry-run
```

Pi パッケージを直接インストールします。

```bash
pi install npm:@ssbun/csl-agent-kit
```

Pi で `/reload` を実行し、`/skill:task` を試してください。

CLI を繰り返し使う場合は、グローバルにインストールできます。

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

npm パッケージと現在のソースではバージョンが異なる場合があります。バッジが示すのは npm の公開バージョンです。ここで紹介する機能には、より新しいソースが必要な場合があります。変更内容は [CHANGELOG](../../../CHANGELOG.md) を参照してください。

基本スキルは CSL Skills なしで利用できます。追加の開発用・分野別スキルはリンク先の手順で別途インストールしてください。そちらのインストーラーには Node.js 22.18 以上が必要です。Pi では Pi CLI も必要です。 [インストールガイド（中国語）](../../guide.md#源码检出与技能安装)

## できること

| 場面 | 使うスキル | 結果 |
| --- | --- | --- |
| 変更の計画 | `task`, `task-grill` | コードを変更する前に、期待する結果を明確にし、未決事項を解消します。 |
| タスクの実行 | `task` | 単一のタスクを実行するか複数のタスクを順に進め、後で再開できるように進捗を保存します。 |
| 複数のタスクに共通の要件を適用する | `task`, `agent-rules`, `agent-sops` | 長期にわたる仕様、永続的なルール、場面ごとの手順を維持します。 |
| 変更のレビュー | `task` | ファイルを編集せずに問題点を報告します。 |

タスクには、計画の作成、単一の成果の実行、複数の成果の調整という用途があります。既定の確認モードでは、実質的な実装の前に目標を提示します。SOLO はユーザーが許可した範囲で、ワークフロー上の繰り返しの確認を減らします。レビューはリスクに応じて行います。複雑な作業やリスクの高い作業では独立レビューが必須です。完了できなければ再試行するか、タスクをブロックしたままにします。

## Session Guard

`/guard` · Mission · Activity · Instructions · History · [Session Guard ガイド（中国語）](../../../pi/GUARDS.md)

## スキル一覧

[Pi](../../../package.json) · [skills/meta](../../../skills/meta/) · 9 `SKILL.md`

| 分類 | スキル |
| --- | --- |
| タスクとトピック | [task](../../../skills/meta/task/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md) |
| エージェント用ツール | [agent-guard](../../../skills/meta/agent-guard/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md) |
| 補助ツール | [archive](../../../skills/meta/archive/SKILL.md) |

[CSL Skills](https://github.com/SSBun/csl-skills#readme) には `repo-map`、`bug-fix`、`git-conflict` など別途インストールする 14 個のスキルがあります。組み込みのコミットフックは削除されましたが、同コレクションの `commit-guard` は手動で実行できます。 **非公開リポジトリのためアクセス権が必要です**。

## よく使う設定

拡張機能を読み込んだ Pi で、次のコマンドを実行します。

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings` でレビューモデル、推論レベル、タスクの確認設定を指定します。レビューモデルと推論レベルの既定値は親セッションから継承します。`solo` は現在のプロジェクトの設定を保存し、`inherit` はプロジェクト固有の設定を削除します。これらの Pi コマンドには拡張機能が必要です。

ユーザーデータの既定の場所は `~/.csl-agent-kit/` です。`CSL_AGENT_KIT_HOME` で変更できます。プロジェクトデータの配置先は `.csl-agent-kit/` です。古いワークスペースのデータを移す前に、インストール済みの読み書き機能が対応しているかを確認し、[docs/storage.md](../../../docs/storage.md) で明示的に移行します。

詳細は[設定ガイド](../../../docs/guide.md)と[ストレージ仕様](../../../docs/storage.md)を参照してください。

## 対応範囲と制限

- `archive` は現在の Pi セッションで選択したメッセージを保存します。`agent-guard` には Pi の Guard 拡張機能が必要です。
- 更新後はホストの手順に従って再読み込みしてください。実行中のセッションはキャッシュ済みのスキルや拡張機能を使い続けることがあります。
- モデルや外部サービスには別途認証情報や利用枠が必要な場合があります。インストールだけでアクセス権は付与されません。
- 言語の切り替えはプロジェクトの README に適用されます。画面やリファレンス文書の対応言語はそれぞれ異なります。
- [GitHub 共有画像](../../assets/github-preview.png) · [編集可能な SVG](../../assets/github-preview.svg) · [プレスキット](../../press-kit.md)

## 関連ドキュメント

| 目的 | 参照先 |
| --- | --- |
| インストール方法を選ぶ、ルールを設定する、Pi 拡張機能を使う | [設定ガイド](../../../docs/guide.md) |
| データの保存場所と移行の制約を理解する | [ストレージ仕様](../../../docs/storage.md) |
| 長期トピックと共通仕様を管理する | [Topic の仕様](../../../skills/meta/task/references/operations.md) |
| 自動化フックを作る、管理する | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [設計ノート](../../../docs/rfcs/agent-hooks.md) |
| サードパーティ製スキルの出所と上流の変更を確認する | [サードパーティ製スキルの取り込み手順](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| 変更履歴を確認する | [CHANGELOG](../../../CHANGELOG.md) |

## 開発とコントリビューション

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --dry-run --json
```

上記のコマンドで CLI の構文を確認し、インストールをプレビューできます。この時点でホストには何もインストールされません。ローカル開発では `npm link` の後にインストーラーを実行できます。Pi ではリポジトリ直下で `pi install .` を実行できます。

[CI ワークフロー](../../../.github/workflows/validate.yml)は Node.js 18 と 20 で CLI チェックを、22.19.0 で全体チェックを行います。`npm run check` はテストスイートを含みます。バッジからリモートの CI 状態を確認できます。

問題は [Issues](https://github.com/SSBun/csl-agent-kit/issues) で報告してください。ホスト、バージョン、再現手順、機密情報を除いた出力を添えてください。Pull Request も歓迎します。スキルパッケージを変更した場合は [AGENTS.md](../../../AGENTS.md) に従い、対象の品質チェックを実行してください。ブランド素材はリポジトリ内の編集可能な SVG です。第三者のブランド素材は含まれていません。

## ライセンス

[MIT](../../../LICENSE) · © 2026 CSL。取り込んだ各スキルの出所とライセンス条件は、各ディレクトリの `.repository.json` とライセンスファイルを参照してください。
