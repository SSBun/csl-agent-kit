<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="스킬과 워크플로를 연결하는 C자형 CSL Agent Kit 로고">

# CSL Agent Kit

**코딩 에이전트에 스킬, 규칙, 작업 워크플로를 추가하세요.**

Claude Code, Codex, Cursor, Pi를 위한 개인용 에이전트 도구 모음입니다. 스킬을 개별적으로 쓰거나 작업 관리, 규칙, 표준 운영 절차(SOP), Pi 확장 기능을 함께 설치할 수 있습니다.

[![npm 버전](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 이상](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![라이선스 MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Claude Code](https://img.shields.io/badge/Claude_Code-Integration-D97757?style=flat-square&logo=claude&logoColor=white)](#호스트-선택)
[![Codex](https://img.shields.io/badge/Codex-Integration-412991?style=flat-square)](#호스트-선택)
[![Cursor](https://img.shields.io/badge/Cursor-Integration-181717?style=flat-square)](#호스트-선택)
[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](#호스트-선택)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[빠른 시작](#빠른-시작) · [호스트 선택](#호스트-선택) · [스킬 목록](#스킬-목록) · [설정 가이드](../../../docs/guide.md) · [문제 신고](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · [简体中文](../zh-CN/README.md) · [繁體中文](../zh-TW/README.md) · [日本語](../ja/README.md) · **한국어** · [Deutsch](../de/README.md) · [Français](../fr/README.md) · [Español](../es/README.md) · [Português (Brasil)](../pt-BR/README.md) · [Русский](../ru/README.md)

</div>

## 사용 예시

설치 후 스킬을 지원하는 에이전트에 작업을 설명하거나 이름을 지정해 스킬을 호출합니다.

```text
repo-map을 사용해 이 저장소의 진입점, 주요 모듈, 호출 관계를 찾아 주세요.
bug-fix를 사용해 이 예외의 원인을 찾고 수정해 주세요.
task-plan을 사용해 이 변경의 구현 계획을 세워 주세요. 제품 코드는 아직 수정하지 마세요.
```

위 내용은 요청 예시입니다. 응답은 호스트와 모델이 생성합니다. 아래 CLI 도움말 출력에서는 색상과 업데이트 알림을 생략했습니다.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]
  csl-agent-kit memory <command> [options]

Run "csl-agent-kit install --help" or "csl-agent-kit memory --help" for details.
```

## 빠른 시작

CLI에는 **Node.js 18 이상**이 필요합니다. 에이전트는 별도로 설치하세요. Pi 확장 기능에는 호환되는 Pi 환경이 필요하며 각 확장의 지원 범위는 실행 환경에 따라 다릅니다.

먼저 설치 내용을 미리 확인합니다.

```bash
npx @ssbun/csl-agent-kit install --all --dry-run
```

설치 대상을 정한 뒤 대화형 설치 프로그램을 실행합니다.

```bash
npx @ssbun/csl-agent-kit install
```

설치 프로그램에서 Cursor 로컬 플러그인, Codex 플러그인, Pi 패키지를 선택할 수 있습니다. 설치 과정에서는 연동 설정, 링크, 등록 정보를 만들거나 수정하고 호스트 명령을 실행할 수 있습니다. `--dry-run`은 계획만 표시합니다. 선택 사항은 사용자 데이터 디렉터리에 저장되고 다음 실행 때 미리 선택됩니다. 설치 후 호스트 지침에 따라 다시 로드하고 위의 스킬을 사용해 보세요.

CLI를 자주 사용한다면 전역으로 설치할 수 있습니다.

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

npm 패키지와 현재 소스의 버전은 다를 수 있습니다. 배지는 npm에 배포된 버전을 표시합니다. 이 문서에 설명된 기능에는 더 최신 소스가 필요할 수 있습니다. 변경 내역은 [CHANGELOG](../../../CHANGELOG.md)를 참고하세요.

## 호스트 선택

| 호스트 | 설치 방법 | 사용 방법 및 제한 |
| --- | --- | --- |
| Claude Code | 아래 플러그인 마켓플레이스 명령 | `/csl:<skill-name>`으로 스킬을 호출합니다. 수명 주기 훅을 지원합니다. |
| Codex | `csl-agent-kit install --target codex-plugin` | 공유 스킬과 수명 주기 훅이 포함된 저장소 루트 플러그인을 설치합니다. |
| Cursor | `csl-agent-kit install --target cursor` | 설치 후 `Developer: Reload Window`를 실행합니다. 이 연동은 프롬프트 컨텍스트 삽입을 지원하지 않습니다. |
| Pi | `csl-agent-kit install --target pi` | 기본 호출 방식은 `/skill:<skill-name>`입니다. 확장 기능은 명령 별칭, 컨텍스트 연동, 설정 패널을 제공합니다. |

Claude Code는 자체 플러그인 마켓플레이스에서 설치합니다.

```text
/plugin marketplace add SSBun/csl-agent-kit
/plugin install csl@SSBun-csl-agent-kit
```

스킬만 설치하려면 독립 실행형 [Agent Skills CLI](https://skills.sh/)를 사용합니다.

```bash
npx skills add SSBun/csl-agent-kit --list
npx skills add SSBun/csl-agent-kit --skill repo-map -a codex -g -y
```

`-a codex`를 사용하는 호스트에 맞게 바꾸세요. 예를 들어 `-a cursor`를 사용할 수 있습니다. 이 방법은 스킬만 설치합니다. 훅과 Pi 확장 기능을 사용하려면 전체 플러그인을 별도로 설치하세요. 다른 버전이 로드되지 않도록 스킬마다 사본을 하나만 유지하세요. 추가 옵션은 [설정 가이드](../../../docs/guide.md#安装选项)를 참고하세요.

## 활용 사례

| 상황 | 기능 | 결과 |
| --- | --- | --- |
| 낯선 저장소를 살펴보거나 오류 진단 | `repo-map`, `bug-fix`, `git-conflict` | 진입점, 호출 관계, 오류 근거를 바탕으로 코드를 이해하거나 문제를 해결합니다. |
| 작업을 중단한 뒤 재개 | `task`, `task-plan`, `task-queue` | 목표, 진행 상황, 근거, 재개에 필요한 정보를 작업 기록에 남깁니다. |
| 여러 작업에 공통 요건 적용 | `topic`, `agent-rules`, `agent-sops` | 장기 명세, 지속적으로 적용할 규칙, 상황별 절차를 관리합니다. |
| 작업 간에 지식 재사용 | `agent-memory` | 사용자와 프로젝트의 Markdown에서 현재 지식을 읽습니다. Pi에서 백그라운드로 관리할 수 있습니다. |
| 스킬 점검 및 전달 | `task-review`, `skill-quality`, `commit-guard` | 결과를 검토하고 스킬 패키지에 결정적 검사를 수행합니다. 임시 검토 주석이 커밋에 들어가지 않도록 보호합니다. |

작업 워크플로는 계획 작성, 단일 결과 실행, 여러 결과 조율을 지원합니다. 기본 확인 모드는 본격적인 구현 전에 목표를 보여 줍니다. SOLO는 사용자가 허용한 범위 안에서 반복 확인을 줄입니다. 검토 수준은 위험에 따라 정합니다. 복잡하거나 위험이 높은 작업에는 독립 검토와 하위 에이전트를 지원하는 호스트가 필요합니다.

## 스킬 목록

공유 스킬은 개방형 [Agent Skills](https://agentskills.io) 표준을 따릅니다. 호스트는 [skills](../../../skills/)의 최하위 디렉터리에 있는 `SKILL.md`를 통해 활성 스킬을 찾습니다. 호출 방식은 호스트에 따라 다릅니다.

| 분류 | 스킬 |
| --- | --- |
| 이해와 설명 | [repo-map](../../../skills/dev/repo-map/SKILL.md), [project-index](../../../skills/dev/project-index/SKILL.md), [tldr](../../../skills/dev/tldr/SKILL.md), [align](../../../skills/dev/align/SKILL.md), [eli5](../../../skills/dev/eli5/SKILL.md) |
| 개발과 협업 | [brainstorming](../../../skills/dev/brainstorming/SKILL.md), [bug-fix](../../../skills/dev/bug-fix/SKILL.md), [git-conflict](../../../skills/dev/git-conflict/SKILL.md), [code-inline-review](../../../skills/dev/code-inline-review/SKILL.md), [commit-guard](../../../skills/dev/commit-guard/SKILL.md) |
| 작업과 주제 | [task](../../../skills/meta/task/SKILL.md), [task-plan](../../../skills/meta/task-plan/SKILL.md), [task-queue](../../../skills/meta/task-queue/SKILL.md), [task-review](../../../skills/meta/task-review/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md), [topic](../../../skills/meta/topic/SKILL.md) |
| 규칙과 데이터 | [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-migration](../../../skills/meta/agent-migration/SKILL.md), [archive](../../../skills/meta/archive/SKILL.md), [skill-quality](../../../skills/meta/skill-quality/SKILL.md) |
| 그래픽과 디자인 | [beautiful-mermaid](../../../skills/dev/beautiful-mermaid/SKILL.md), [create-app-icon](../../../skills/domain/create-app-icon/SKILL.md), [figma-describe](../../../skills/domain/figma-describe/SKILL.md) |
| 내부 업무 | [venom-cli](../../../skills/domain/venom-cli/SKILL.md), [yunxiao](../../../skills/domain/yunxiao/SKILL.md) — 知乎 업무 환경용 스킬입니다. 해당 도구, 계정, 권한이 필요합니다. |

`code-inline-review`는 명시적으로 요청받았을 때만 소스에 임시 검토 주석을 추가합니다. `archive`는 현재 Pi 세션에서 선택한 범위의 표시 메시지를 보관합니다. `deliberate`, `adversarial-review`, `analyze-project`, `release`, `zhihu`는 [보관 목록](../../../deprecated/README.md)에 있습니다. `deliberate`와 `adversarial-review`의 보관용 구현은 아직 `main`에 들어 있지 않습니다. 일반적인 `task-review`는 계속 사용할 수 있습니다.

독립 `task-execute` 스킬과 `task-topic` 이름을 사용하려면 작업 워크플로 업데이트가 포함된 소스가 필요합니다. 표의 링크는 `main`의 현재 항목을 가리킵니다.

## 자주 사용하는 설정

확장 기능을 불러온 Pi에서 다음 명령을 사용합니다.

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings`에서 검토 모델, 추론 수준, 작업 확인 설정을 지정합니다. 기본 검토 모델과 추론 수준은 상위 세션에서 물려받습니다. `solo`는 현재 프로젝트의 저장된 기본 설정을 변경하고 `inherit`는 프로젝트의 재정의를 제거합니다. 이 Pi 명령에는 확장 기능이 필요합니다.

Session Guard를 사용하려면 Pi에서 CSL Agent Kit의 Guard 확장 기능을 불러와야 합니다. `/guard create`는 자체 데몬, 세션, 타이머가 있는 Guard를 시작하고 `/guard`는 선택 메뉴를 엽니다. Guard는 작업 및 주제와 같은 패널을 사용합니다. 초기 버전은 Rex로 터미널을 봅니다. 사용법, 수명 주기, 지원 범위는 [Session Guard 가이드](../../../pi/GUARDS.md)를 참고하세요.

사용자 데이터 경로의 기본값은 `~/.csl-agent-kit/`이며 `CSL_AGENT_KIT_HOME`으로 바꿀 수 있습니다. 프로젝트 데이터의 목표 경로는 `.csl-agent-kit/`입니다. 기존 작업 공간의 데이터를 옮기기 전에 설치된 읽기·쓰기 구성 요소의 지원 범위를 확인하고 `agent-migration`으로 명시적으로 이전하세요. 구형 Memory 형식은 읽기 전용이며 명시적인 업그레이드가 필요합니다. 기존 Context/Lessons를 자동으로 가져오거나 과거 백업을 만들지 않습니다.

자세한 내용은 [설정 가이드](../../../docs/guide.md), [저장소 명세](../../../docs/storage.md), [Memory 문서](../../../docs/memory.md)를 참고하세요.

## 지원 범위와 제한

- 범용 스킬과 내부 업무를 포함한 개인용 도구 모음입니다. 작업에 맞는 스킬을 선택하세요.
- 컨텍스트 삽입, 명령, 도구 지원은 호스트마다 다릅니다. Pi는 세션 Memory의 백그라운드 관리를 지원합니다.
- 업데이트한 뒤 호스트 지침에 따라 다시 로드하세요. 이미 실행 중인 세션은 캐시된 스킬이나 확장 기능을 계속 사용할 수 있습니다.
- 모델, 이미지 생성, 디자인 플랫폼, 내부 업무에는 별도 인증 정보, 서비스, 할당량이 필요할 수 있습니다. 설치만으로 접근 권한이 부여되지는 않습니다.
- 언어 전환은 프로젝트 README에 적용됩니다. 소프트웨어 화면과 참조 문서에서 사용할 수 있는 언어는 다를 수 있습니다.
- 저장소에 [공유 이미지](../../../docs/assets/social-preview.png)와 [편집 가능한 SVG](../../../docs/assets/social-preview.svg)가 있습니다. GitHub 저장소는 현재 기본 공유 미리보기를 사용합니다.

## 문서

| 하려는 작업 | 참고할 문서 |
| --- | --- |
| 설치 방식 선택, 규칙 설정, Pi 확장 기능 사용 | [설정 가이드](../../../docs/guide.md) |
| 데이터 위치와 마이그레이션 제한 확인 | [저장소 명세](../../../docs/storage.md) |
| 지식 검색, 백그라운드 관리 설정, 구형 Memory 업그레이드 | [Memory](../../../docs/memory.md) |
| 장기 주제 및 공유 명세 관리 | [Topic 명세](../../../skills/meta/topic/references/topic-contract.md) |
| 자동화 훅 생성 또는 관리 | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [설계 문서](../../../docs/rfcs/agent-hooks.md) |
| 타사 스킬 출처와 업스트림 변경 내용 확인 | [타사 스킬 통합 절차](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| 변경 이력 확인 | [CHANGELOG](../../../CHANGELOG.md) |

## 개발과 기여

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --all --dry-run --json
```

위 명령은 CLI 구문을 확인하고 설치를 미리 보여 줍니다. 호스트 연동은 설치하지 않습니다. 로컬 개발에서는 `npm link`를 실행한 후 설치 프로그램을 실행할 수 있습니다. Pi에서는 저장소 루트에서 `pi install .`을 실행할 수 있습니다.

[CI 워크플로](../../../.github/workflows/validate.yml)는 Node.js 18과 20에서 CLI를 검사하고 22.19.0에서 전체 검사를 실행합니다. `npm run check`는 테스트 모음을 포함합니다. 배지는 현재 원격 CI 상태에 연결됩니다.

[Issues](https://github.com/SSBun/csl-agent-kit/issues)에 문제를 신고할 때 호스트, 버전, 재현 단계, 민감 정보를 제거한 출력을 함께 제공하세요. Pull Request도 환영합니다. 스킬 패키지를 바꿀 때는 [AGENTS.md](../../../AGENTS.md)를 따르고 해당 품질 검사를 실행하세요. 브랜드 소재는 저장소의 편집 가능한 SVG이며 타사 브랜드 그래픽을 사용하지 않습니다.

## 라이선스

[MIT](../../../LICENSE) · © 2026 CSL. 가져온 스킬의 출처와 라이선스 조건은 각 스킬의 `.repository.json`과 라이선스 파일을 참고하세요.
