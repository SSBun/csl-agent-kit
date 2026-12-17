<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="スキルとワークフローをつなぐ C 字型の CSL Agent Kit ロゴ">

# CSL Agent Kit

**Pi 専用のネイティブエージェントフレームワーク。**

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

## 使用例

```text
task-plan を使って、この変更の実装計画を作ってください。製品コードの変更はまだ行わないでください。
task-review で現在の変更をレビューし、ファイルを編集せずに問題点を報告してください。
agent-rules でこのプロジェクトに適用されるルールを一覧表示してください。
```

これはプロンプトの例です。回答はホストとモデルが生成します。以下の CLI ヘルプ出力では、色と更新通知を省略しています。

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]

Run "csl-agent-kit install --help" for details.
```

## クイックスタート

先に Pi をインストールしてください。CLI には Node.js 18 以上が必要です。

まず、インストール内容をプレビューします。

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
| 変更の計画 | `task-plan`, `task-grill` | コードを変更する前に、期待する結果を明確にし、未決事項を解消します。 |
| タスクの実行 | `task-execute`, `task-queue` | 単一のタスクを実行するか複数のタスクを順に進め、後で再開できるように進捗を保存します。 |
| 複数のタスクに共通の要件を適用する | `task-topic`, `agent-rules`, `agent-sops` | 長期にわたる仕様、永続的なルール、場面ごとの手順を維持します。 |
| 変更のレビュー | `task-review` | ファイルを編集せずに問題点を報告します。 |

タスクには、計画の作成、単一の成果の実行、複数の成果の調整という用途があります。既定の確認モードでは、実質的な実装の前に目標を提示します。SOLO はユーザーが許可した範囲で、ワークフロー上の繰り返しの確認を減らします。レビューはリスクに応じて行います。複雑な作業やリスクの高い作業では、隔離されたサブエージェントが利用できる場合に独立レビューを行います。利用できない場合は、自動レビューを省略した理由を記録して報告します。自己点検、最終検証、明示的に依頼されたレビューは引き続き必須です。

## Session Guard · Pi で CSV 出力を監督する

Pi で CSL Agent Kit の Guard 拡張機能を読み込み、`/guard` でパネルを開きます。初回は Enter を押すと既定の名前 `supervisor` で作成できます。チャットで目標を伝えます。

> CSV 出力を監督してください。列名が合意した一覧と一致し、カンマを含む値が一つの列に収まることを確認してください。公開前に私の承認を求めてください。

完了条件を確認し、パネルで `/start` を実行します。`/check` では指示を送らずに最新の結果を確認できます。承認が必要な場合はメインセッションに戻って判断します。

![CSV の検証項目が二つのうち一つ完了し、エージェントが出力を確認中](../../assets/guard-preview.png)

*サンプルデータによるデザインプレビューです。列名は一致しました。カンマを含む値の検証には出力例が必要です。*

<details>
<summary>Guard による結果の検証と中断時の動作</summary>

メインエージェントのターンが終わるか、確認時刻になると、Guard は公開された結果を調べます。メインエージェントが待機中なら、許可された次の作業を依頼できます。作業はメインエージェントが実行します。

完了条件ごとに根拠が必要です。進捗報告だけでは完了になりません。一時的な障害は後で再確認できます。承認が必要なら待機し、配信結果が不明な指示は自動で再送しません。

![ツールの結果、承認依頼、エラー、再試行の例](../../assets/guard-activity.png)

*`/guard-preview` の模擬イベントです。プレビューでは表示中のツールを実行しません。*

</details>

Pi のパネルに Rex は不要です。別ウィンドウで端末を開く場合のみ Rex が必要です。メインセッションが終了すると監督も停止します。 [Session Guard ガイド（中国語）](../../../pi/GUARDS.md)

## スキル一覧

現在のソースの [skills/meta](../../../skills/meta/) には 15 個のスキルが含まれます。各リンクから対応する `SKILL.md` を開けます。

| 分類 | スキル |
| --- | --- |
| タスクとトピック | [task](../../../skills/meta/task/SKILL.md), [task-execute](../../../skills/meta/task-execute/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md), [task-plan](../../../skills/meta/task-plan/SKILL.md), [task-queue](../../../skills/meta/task-queue/SKILL.md), [task-review](../../../skills/meta/task-review/SKILL.md), [task-topic](../../../skills/meta/task-topic/SKILL.md) |
| エージェント用ツール | [agent-guard](../../../skills/meta/agent-guard/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-migration](../../../skills/meta/agent-migration/SKILL.md), [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md) |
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

ユーザーデータの既定の場所は `~/.csl-agent-kit/` です。`CSL_AGENT_KIT_HOME` で変更できます。プロジェクトデータの配置先は `.csl-agent-kit/` です。古いワークスペースのデータを移す前に、インストール済みの読み書き機能が対応しているかを確認し、`agent-migration` で明示的に移行します。

詳細は[設定ガイド](../../../docs/guide.md)と[ストレージ仕様](../../../docs/storage.md)を参照してください。

## 対応範囲と制限

- `archive` は現在の Pi セッションで選択したメッセージを保存します。`agent-guard` には Pi の Guard 拡張機能が必要です。
- 更新後はホストの手順に従って再読み込みしてください。実行中のセッションはキャッシュ済みのスキルや拡張機能を使い続けることがあります。
- モデルや外部サービスには別途認証情報や利用枠が必要な場合があります。インストールだけでアクセス権は付与されません。
- 言語の切り替えはプロジェクトの README に適用されます。画面やリファレンス文書の対応言語はそれぞれ異なります。
- リポジトリに[共有用画像](../../../docs/assets/social-preview.png)と[編集可能な SVG](../../../docs/assets/social-preview.svg)があります。GitHub リポジトリでは現在も既定のソーシャルプレビューを使用しています。

## 関連ドキュメント

| 目的 | 参照先 |
| --- | --- |
| インストール方法を選ぶ、ルールを設定する、Pi 拡張機能を使う | [設定ガイド](../../../docs/guide.md) |
| データの保存場所と移行の制約を理解する | [ストレージ仕様](../../../docs/storage.md) |
| 長期トピックと共通仕様を管理する | [Topic の仕様](../../../skills/meta/task-topic/references/topic-contract.md) |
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
