<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="스킬과 워크플로를 연결하는 C자형 CSL Agent Kit 로고">

# CSL Agent Kit

*이제는 코드를 한 줄 한 줄 직접 쓰지 않더라도, 내 프로젝트에서 무슨 일이 일어나고 있는지는 여전히 알아야 합니다.*

**Pi 세션이 바뀌어도 작업 진행 상황을 확인하세요.**

Pi에서 작업 관리, 하위 에이전트 협업, 검토, 메모리, 규칙 및 세션 감독을 지원합니다.

[![npm 버전](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 이상](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![라이선스 MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](https://pi.dev/)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[빠른 시작](#빠른-시작) · [스킬 목록](#스킬-목록) · [설정 가이드](../../../docs/guide.md) · [문제 신고](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · [简体中文](../zh-CN/README.md) · [繁體中文](../zh-TW/README.md) · [日本語](../ja/README.md) · **한국어** · [Deutsch](../de/README.md) · [Français](../fr/README.md) · [Español](../es/README.md) · [Português (Brasil)](../pt-BR/README.md) · [Русский](../ru/README.md)

</div>

## 세 작업 중 어떤 작업이 내 결정을 기다릴까요?

어제 JSON 출력을 유지하기로 했습니다. 오늘 새 Pi 세션에서 `/tasks`를 열면 두 작업이 막혀 있습니다. 직접 결정할 일은 하나입니다.

| 예시 작업 | 상태 | 다음 단계 |
| --- | --- | --- |
| `api-fields` | 차단됨 | CSV 열 순서를 `id,name` 또는 `name,id`로 정합니다. |
| `csv-export` | 차단됨 | 열 순서가 정해질 때까지 기다리고 JSON 관련 결정을 확인합니다. |
| `fix-label` | 진행 중 | 오타 수정은 독립적으로 계속할 수 있습니다. |

[모델 호출 없이 예시 기록 만들기(중국어)](../../three-tasks.md) · [소스 설치(영어)](../../release-candidate.md)

<details>
<summary>프롬프트 예시와 CLI 도움말</summary>


```text
task를 사용해 이 변경의 구현 계획을 세워 주세요. 제품 코드는 아직 수정하지 마세요.
task로 현재 변경 사항을 검토하고 파일을 수정하지 말고 문제만 알려 주세요.
agent-rules로 이 프로젝트에 적용되는 규칙을 나열해 주세요.
```

위 내용은 요청 예시입니다. 응답은 호스트와 모델이 생성합니다. 아래 CLI 도움말 출력에서는 색상과 업데이트 알림을 생략했습니다.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]

Run "csl-agent-kit install --help" for details.
```

</details>

## 빠른 시작

이 안내는 소스 버전 기준입니다. `npm view @ssbun/csl-agent-kit version`으로 확인하세요. npm 5.0.0에는 Guard, Memory, Settings, Subagent 확장이 없습니다. [설치 안내(영어)](../../release-candidate.md)

Memory는 기본으로 켜져 있습니다. 지원되는 macOS와 Linux에서는 설치 시 또는 첫 프로젝트 세션에 약 639 MB의 모델을 다운로드할 수 있습니다. 기록은 로컬에 평문으로 저장되며 화면에 표시된 대화와 프로젝트 검증 자료가 설정한 모델 제공업체에 전송될 수 있습니다. 설치와 Pi 실행 시 모두 `CSL_MEMORY_ENABLED=0`을 설정하면 Memory가 꺼지고 `CSL_MEMORY_EMBEDDING=0`은 임베딩만 끕니다. 추가 모델 호출에 비용이 들 수 있습니다.

Pi에 CSV 내보내기 계획만 세우고 JSON을 유지하기로 한 결정을 기록해 달라고 하세요. 같은 프로젝트의 새 세션에서 `/tasks`를 열어 진행 상황과 결정을 확인하세요.

먼저 Pi를 설치하세요. CLI에는 Node.js 18 이상이 필요합니다.

### 소스에서 데모 실행

[두 세션 안내서(영어)](../../release-candidate.md)에 따라 Memory를 끄고 로컬 소스를 설치하세요.

### npm 배포판

설치 내용을 미리 확인합니다. `--dry-run`을 지정해도 `npx`가 패키지를 다운로드하고 설치 스크립트를 실행할 수 있습니다.

```bash
npx @ssbun/csl-agent-kit install --dry-run
```

Pi 패키지를 직접 설치하세요.

```bash
pi install npm:@ssbun/csl-agent-kit
```

Pi에서 `/reload`를 실행한 후 `/skill:task`를 사용해 보세요.

CLI를 자주 사용한다면 전역으로 설치할 수 있습니다.

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

npm 패키지와 현재 소스의 버전은 다를 수 있습니다. 배지는 npm에 배포된 버전을 표시합니다. 이 문서에 설명된 기능에는 더 최신 소스가 필요할 수 있습니다. 변경 내역은 [CHANGELOG](../../../CHANGELOG.md)를 참고하세요.

기본 스킬은 CSL Skills 없이 사용할 수 있습니다. 추가 개발 및 분야별 스킬은 해당 저장소의 안내에 따라 별도로 설치하세요. 해당 설치 프로그램은 Node.js 22.18 이상이 필요하며 Pi 사용자는 Pi CLI도 필요합니다. [설치 안내(중국어)](../../guide.md#源码检出与技能安装)

## 활용 사례

| 상황 | 기능 | 결과 |
| --- | --- | --- |
| 변경 계획 수립 | `task`, `task-grill` | 코드를 수정하기 전에 기대하는 결과를 정하고 미해결 사항을 확인합니다. |
| 작업 실행 | `task` | 한 작업을 실행하거나 여러 작업을 순서대로 진행하고 나중에 재개할 수 있도록 진행 상황을 저장합니다. |
| 여러 작업에 공통 요건 적용 | `task`, `agent-rules`, `agent-sops` | 장기 명세, 지속적으로 적용할 규칙, 상황별 절차를 관리합니다. |
| 변경 사항 검토 | `task` | 파일을 수정하지 않고 문제를 보고합니다. |

작업 워크플로는 계획 작성, 단일 결과 실행, 여러 결과 조율을 지원합니다. 기본 확인 모드는 본격적인 구현 전에 목표를 보여 줍니다. SOLO는 사용자가 허용한 범위 안에서 반복 확인을 줄입니다. 검토 수준은 위험에 따라 정합니다. 복잡하거나 위험이 높은 작업은 독립 검토가 필요합니다. 검토를 마칠 수 없으면 다시 시도하거나 작업을 차단 상태로 유지합니다.

## Session Guard

`/guard` · Mission · Activity · Instructions · History · [Session Guard 가이드(중국어)](../../../pi/GUARDS.md)

## 스킬 목록

[Pi](../../../package.json) · [skills/meta](../../../skills/meta/) · 9 `SKILL.md`

| 분류 | 스킬 |
| --- | --- |
| 작업과 주제 | [task](../../../skills/meta/task/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md) |
| 에이전트 도구 | [agent-guard](../../../skills/meta/agent-guard/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md) |
| 보조 도구 | [archive](../../../skills/meta/archive/SKILL.md) |

[CSL Skills](https://github.com/SSBun/csl-skills#readme)는 `repo-map`, `bug-fix`, `git-conflict` 등 별도로 설치하는 스킬 14개를 제공합니다. 내장 커밋 훅은 제거되었지만 이 모음의 `commit-guard`는 수동으로 실행할 수 있습니다. **비공개 저장소이므로 접근 권한이 필요합니다**.

## 자주 사용하는 설정

확장 기능을 불러온 Pi에서 다음 명령을 사용합니다.

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings`에서 검토 모델, 추론 수준, 작업 확인 설정을 지정합니다. 기본 검토 모델과 추론 수준은 상위 세션에서 물려받습니다. `solo`는 현재 프로젝트의 저장된 기본 설정을 변경하고 `inherit`는 프로젝트의 재정의를 제거합니다. 이 Pi 명령에는 확장 기능이 필요합니다.

사용자 데이터 경로의 기본값은 `~/.csl-agent-kit/`이며 `CSL_AGENT_KIT_HOME`으로 바꿀 수 있습니다. 프로젝트 데이터의 목표 경로는 `.csl-agent-kit/`입니다. 기존 작업 공간의 데이터를 옮기기 전에 설치된 읽기·쓰기 구성 요소의 지원 범위를 확인하고 [docs/storage.md](../../../docs/storage.md)으로 명시적으로 이전하세요.

자세한 내용은 [설정 가이드](../../../docs/guide.md)와 [저장소 명세](../../../docs/storage.md)를 참고하세요.

## 지원 범위와 제한

- `archive`는 현재 Pi 세션에서 선택한 메시지를 저장합니다. `agent-guard`에는 Pi Guard 확장 기능이 필요합니다.
- 업데이트한 뒤 호스트 지침에 따라 다시 로드하세요. 이미 실행 중인 세션은 캐시된 스킬이나 확장 기능을 계속 사용할 수 있습니다.
- 모델과 외부 서비스에는 별도 인증 정보나 할당량이 필요할 수 있습니다. 설치만으로 접근 권한이 부여되지는 않습니다.
- 언어 전환은 프로젝트 README에 적용됩니다. 소프트웨어 화면과 참조 문서에서 사용할 수 있는 언어는 다를 수 있습니다.
- [GitHub 공유 이미지](../../assets/github-preview.png) · [편집 가능한 SVG](../../assets/github-preview.svg) · [미디어 자료](../../press-kit.md)

## 문서

| 하려는 작업 | 참고할 문서 |
| --- | --- |
| 설치 방식 선택, 규칙 설정, Pi 확장 기능 사용 | [설정 가이드](../../../docs/guide.md) |
| 데이터 위치와 마이그레이션 제한 확인 | [저장소 명세](../../../docs/storage.md) |
| 장기 주제 및 공유 명세 관리 | [Topic 명세](../../../skills/meta/task/references/operations.md) |
| 자동화 훅 생성 또는 관리 | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [설계 문서](../../../docs/rfcs/agent-hooks.md) |
| 타사 스킬 출처와 업스트림 변경 내용 확인 | [타사 스킬 통합 절차](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| 변경 이력 확인 | [CHANGELOG](../../../CHANGELOG.md) |

## 개발과 기여

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --dry-run --json
```

위 명령은 CLI 구문을 확인하고 설치를 미리 보여 줍니다. 호스트 연동은 설치하지 않습니다. 로컬 개발에서는 `npm link`를 실행한 후 설치 프로그램을 실행할 수 있습니다. Pi에서는 저장소 루트에서 `pi install .`을 실행할 수 있습니다.

[CI 워크플로](../../../.github/workflows/validate.yml)는 Node.js 18과 20에서 CLI를 검사하고 22.19.0에서 전체 검사를 실행합니다. `npm run check`는 테스트 모음을 포함합니다. 배지는 현재 원격 CI 상태에 연결됩니다.

[Issues](https://github.com/SSBun/csl-agent-kit/issues)에 문제를 신고할 때 호스트, 버전, 재현 단계, 민감 정보를 제거한 출력을 함께 제공하세요. Pull Request도 환영합니다. 스킬 패키지를 바꿀 때는 [AGENTS.md](../../../AGENTS.md)를 따르고 해당 품질 검사를 실행하세요. 브랜드 소재는 저장소의 편집 가능한 SVG이며 타사 브랜드 그래픽을 사용하지 않습니다.

## 라이선스

[MIT](../../../LICENSE) · © 2026 CSL. 가져온 스킬의 출처와 라이선스 조건은 각 스킬의 `.repository.json`과 라이선스 파일을 참고하세요.
