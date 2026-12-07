<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="CSL Agent Kit 的 C 形模組標誌，連接技能與工作流程">

# CSL Agent Kit

**讓技能、規範與任務工作流程進入你的程式開發 Agent。**

適用於 Claude Code、Codex、Cursor 和 Pi 的個人 Agent 工具組。按需使用單個技能，或整合任務管理、規則、標準作業程序（SOP）與 Pi 擴充功能。

[![npm 版本](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 或更高版本](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![授權 MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Claude Code](https://img.shields.io/badge/Claude_Code-Integration-D97757?style=flat-square&logo=claude&logoColor=white)](#選擇宿主)
[![Codex](https://img.shields.io/badge/Codex-Integration-412991?style=flat-square)](#選擇宿主)
[![Cursor](https://img.shields.io/badge/Cursor-Integration-181717?style=flat-square)](#選擇宿主)
[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](#選擇宿主)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[快速開始](#快速開始) · [選擇宿主](#選擇宿主) · [技能目錄](#技能目錄) · [設定指南](../../../docs/guide.md) · [回報問題](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · [简体中文](../zh-CN/README.md) · **繁體中文** · [日本語](../ja/README.md) · [한국어](../ko/README.md) · [Deutsch](../de/README.md) · [Français](../fr/README.md) · [Español](../es/README.md) · [Português (Brasil)](../pt-BR/README.md) · [Русский](../ru/README.md)

</div>

## 先看使用方式

安裝後，在支援技能呼叫的 Agent 中直接描述要完成的工作，或明確呼叫技能。

```text
請使用 repo-map，幫我找到這個儲存庫的入口、核心模組和呼叫關係。
請使用 bug-fix，找出這個例外狀況的原因並修正。
請使用 task-plan，為這項需求擬定實作計畫，先別修改產品程式碼。
```

這些是提示詞範例，回覆由宿主與模型產生。以下是 CLI 的說明輸出，省略了版本更新提示和顏色。

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]
  csl-agent-kit memory <command> [options]

Run "csl-agent-kit install --help" or "csl-agent-kit memory --help" for details.
```

## 快速開始

CLI 需要 **Node.js 18 或更高版本**。目標 Agent 需單獨安裝。Pi 擴充功能還依賴相容的 Pi 環境，各擴充功能的支援範圍以實際環境為準。

先預覽安裝動作。

```bash
npx @ssbun/csl-agent-kit install --all --dry-run
```

確認目標後，執行互動式安裝程式。

```bash
npx @ssbun/csl-agent-kit install
```

安裝程式提供 Cursor 本機外掛、Codex 外掛和 Pi 套件選項。安裝會建立或調整宿主整合、連結及註冊，並可能執行對應宿主命令。`--dry-run` 只展示計畫。你的選擇會儲存在使用者資料目錄，下次自動預選。安裝完成後按宿主要求重新載入，再嘗試上面的技能呼叫。

經常使用 CLI 時，可以全域安裝。

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

npm 套件與目前的原始碼版本可能不同。徽章顯示 npm 發布版本，本頁所述功能可能需要更新的原始碼。變更見 [CHANGELOG](../../../CHANGELOG.md)。

## 選擇宿主

| 宿主 | 安裝入口 | 呼叫與邊界 |
| --- | --- | --- |
| Claude Code | 下方外掛市場命令 | 以 `/csl:<skill-name>` 呼叫技能，支援生命週期 Hook。 |
| Codex | `csl-agent-kit install --target codex-plugin` | 安裝儲存庫根目錄的外掛，包含共用技能與生命週期 Hook。 |
| Cursor | `csl-agent-kit install --target cursor` | 安裝後執行 `Developer: Reload Window`。當前整合不支援 Prompt 上下文注入。 |
| Pi | `csl-agent-kit install --target pi` | 原生技能入口為 `/skill:<skill-name>`。套件中的擴充功能提供部分短命令、上下文橋接與設定面板。 |

Claude Code 透過自己的外掛市場安裝。

```text
/plugin marketplace add SSBun/csl-agent-kit
/plugin install csl@SSBun-csl-agent-kit
```

只安裝技能時，可使用獨立的 [Agent Skills CLI](https://skills.sh/)。

```bash
npx skills add SSBun/csl-agent-kit --list
npx skills add SSBun/csl-agent-kit --skill repo-map -a codex -g -y
```

依照使用的宿主替換 `-a codex`，例如 `-a cursor`。此方式只安裝技能。使用 Hook 或 Pi 擴充功能時需另行安裝完整外掛。同一個技能保留一份以免載入錯誤版本。更多安裝選項見[設定指南](../../../docs/guide.md#安装选项)。

## 能解決什麼問題

| 場景 | 能力 | 使用結果 |
| --- | --- | --- |
| 接手陌生儲存庫或定位故障 | `repo-map`, `bug-fix`, `git-conflict` | 從入口、呼叫關係和錯誤證據著手，理解專案或修復問題。 |
| 讓工作可以中斷與接續 | `task`, `task-plan`, `task-queue` | 將目標、進展、證據和接續工作所需資訊儲存在任務紀錄中。 |
| 讓多個任務遵循同一約定 | `topic`, `agent-rules`, `agent-sops` | 維護長期規格、持久規則和依情境載入的流程規範。 |
| 保留跨任務知識 | `agent-memory` | 從適用於使用者和專案的 Markdown 查詢當前知識。Pi 可整合背景維護。 |
| 檢查與交付技能 | `task-review`, `skill-quality`, `commit-guard` | 審查結果、對技能包執行確定性檢查，並防止臨時審查說明進入提交。 |

任務流程區分先規劃、執行一個結果和管理多個結果。預設確認模式會在開始實質變更前顯示目標。SOLO 在使用者授權範圍內減少框架內的重複確認。審查按實際風險分級。複雜或高風險結果需要獨立審查，也需要宿主具備啟動子 Agent 的能力。

## 技能目錄

共用技能採用開放的 [Agent Skills](https://agentskills.io) 標準。宿主透過 [skills](../../../skills/) 最末層目錄中的 `SKILL.md` 找到啟用的技能。呼叫形式依宿主而定。

| 分類 | 技能 |
| --- | --- |
| 理解與講解 | [repo-map](../../../skills/dev/repo-map/SKILL.md), [project-index](../../../skills/dev/project-index/SKILL.md), [tldr](../../../skills/dev/tldr/SKILL.md), [align](../../../skills/dev/align/SKILL.md), [eli5](../../../skills/dev/eli5/SKILL.md) |
| 開發與協作 | [brainstorming](../../../skills/dev/brainstorming/SKILL.md), [bug-fix](../../../skills/dev/bug-fix/SKILL.md), [git-conflict](../../../skills/dev/git-conflict/SKILL.md), [code-inline-review](../../../skills/dev/code-inline-review/SKILL.md), [commit-guard](../../../skills/dev/commit-guard/SKILL.md) |
| 任務與主題 | [task](../../../skills/meta/task/SKILL.md), [task-plan](../../../skills/meta/task-plan/SKILL.md), [task-queue](../../../skills/meta/task-queue/SKILL.md), [task-review](../../../skills/meta/task-review/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md), [topic](../../../skills/meta/topic/SKILL.md) |
| 規範與資料 | [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-migration](../../../skills/meta/agent-migration/SKILL.md), [archive](../../../skills/meta/archive/SKILL.md), [skill-quality](../../../skills/meta/skill-quality/SKILL.md) |
| 圖形與設計 | [beautiful-mermaid](../../../skills/dev/beautiful-mermaid/SKILL.md), [create-app-icon](../../../skills/domain/create-app-icon/SKILL.md), [figma-describe](../../../skills/domain/figma-describe/SKILL.md) |
| 內部業務 | [venom-cli](../../../skills/domain/venom-cli/SKILL.md), [yunxiao](../../../skills/domain/yunxiao/SKILL.md) — 面向知乎業務環境，需要相應工具、帳號與權限。 |

`code-inline-review` 僅在明確要求時在原始碼加入暫時的審查註解。`archive` 保留目前 Pi 工作階段中指定範圍的可見訊息。`deliberate`、`adversarial-review`、`analyze-project`、`release` 和 `zhihu` 列在[封存目錄](../../../deprecated/README.md)。`deliberate` 和 `adversarial-review` 的封存版本尚未進入 `main`。普通 `task-review` 保持可用。

獨立的 `task-execute` 技能和 `task-topic` 名稱需要包含任務工作流程更新的原始碼。上表連結至 `main` 目前的技能入口。

## 常用設定

在已載入擴充功能的 Pi 中執行以下命令。

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings` 管理審查模型、思考強度和任務確認偏好。預設審查模型與思考強度繼承上層工作階段。`solo` 儲存目前專案的偏好設定，`inherit` 移除專案覆寫。這些 Pi 命令依賴對應擴充功能。

Session Guard 需要 Pi 載入 CSL Agent Kit 提供的 Guard 擴充功能。`/guard create` 建立具有獨立 daemon、工作階段和計時器的 Guard，`/guard` 開啟選單。Guard 與任務及 Topic 共用面板，首版透過 Rex 檢視終端機。用法、生命週期與支援邊界見 [Session Guard 指南](../../../pi/GUARDS.md)。

使用者資料目錄預設為 `~/.csl-agent-kit/`，可透過 `CSL_AGENT_KIT_HOME` 指定。專案資料的目標目錄為 `.csl-agent-kit/`。遷移舊工作區前，先確認已安裝的讀寫元件支援哪些目錄，再透過 `agent-migration` 明確遷移。Memory 舊格式資料庫保持唯讀，升級需明確執行。Memory 不自動匯入舊 Context/Lessons 或建立歷史備份。

詳見[設定指南](../../../docs/guide.md)、[統一儲存規範](../../../docs/storage.md)與 [Memory 文件](../../../docs/memory.md)。

## 支援範圍與限制

- 這是個人工具組，包含通用技能與內部業務技能。請選擇適合自己的技能。
- 不同宿主的上下文注入、命令和工具能力有差異。Pi 支援 Memory 工作階段背景維護。
- 更新後按宿主的指示重新載入。已開啟的工作階段可能仍使用快取的技能或擴充功能。
- 模型、影像生成、設計平台和內部業務等能力可能需要額外認證、服務或額度。安裝此套件不會提供這些權限。
- 語言切換適用於專案 README。軟體介面和專題文件的可用語言各有不同。
- 儲存庫包含[分享封面](../../../docs/assets/social-preview.png)和[可編輯 SVG](../../../docs/assets/social-preview.svg)。GitHub 儲存庫目前仍使用預設的分享預覽。

## 文件索引

| 想做什麼 | 文件 |
| --- | --- |
| 選擇安裝方式、設定規則或使用 Pi 擴充功能 | [設定指南](../../../docs/guide.md) |
| 理解資料位置與遷移邊界 | [統一儲存規範](../../../docs/storage.md) |
| 查詢知識、設定背景維護或升級舊版 Memory | [Memory](../../../docs/memory.md) |
| 管理長期主題及共用規格 | [Topic 契約](../../../skills/meta/topic/references/topic-contract.md) |
| 建立或管理自動化 Hook | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [設計說明](../../../docs/rfcs/agent-hooks.md) |
| 檢查第三方技能來源與上游專案的更新 | [本儲存庫的第三方技能整合流程](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| 了解版本變化 | [CHANGELOG](../../../CHANGELOG.md) |

## 開發與貢獻

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --all --dry-run --json
```

以上命令檢查 CLI 語法並預覽安裝，不安裝宿主整合。在本機開發時，可執行 `npm link` 後執行安裝程式。Pi 也可在儲存庫根目錄執行 `pi install .`。

[CI 工作流程](../../../.github/workflows/validate.yml)包含 Node.js 18、20 的 CLI 檢查和 Node.js 22.19.0 的完整檢查。`npm run check` 包含測試套件。徽章連結到遠端 CI 狀態。

歡迎透過 [Issues](https://github.com/SSBun/csl-agent-kit/issues) 報告問題，附宿主、版本、重現步驟和去識別化輸出，也可提交 Pull Request。修改技能套件時，遵循 [AGENTS.md](../../../AGENTS.md) 並執行對應的技能品質檢查。品牌素材由儲存庫內可編輯 SVG 構成，未引入第三方品牌圖形。

## 授權

[MIT](../../../LICENSE) · © 2026 CSL。各項第三方技能的來源和授權條款載於各技能目錄下的 `.repository.json` 和授權文件。
