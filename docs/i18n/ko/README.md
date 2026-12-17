<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="스킬과 워크플로를 연결하는 C자형 CSL Agent Kit 로고">

# CSL Agent Kit

**Pi 전용 네이티브 에이전트 프레임워크**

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

## 사용 예시

```text
task-plan을 사용해 이 변경의 구현 계획을 세워 주세요. 제품 코드는 아직 수정하지 마세요.
task-review로 현재 변경 사항을 검토하고 파일을 수정하지 말고 문제만 알려 주세요.
agent-rules로 이 프로젝트에 적용되는 규칙을 나열해 주세요.
```

위 내용은 요청 예시입니다. 응답은 호스트와 모델이 생성합니다. 아래 CLI 도움말 출력에서는 색상과 업데이트 알림을 생략했습니다.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]

Run "csl-agent-kit install --help" for details.
```

## 빠른 시작

먼저 Pi를 설치하세요. CLI에는 Node.js 18 이상이 필요합니다.

먼저 설치 내용을 미리 확인합니다.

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
| 변경 계획 수립 | `task-plan`, `task-grill` | 코드를 수정하기 전에 기대하는 결과를 정하고 미해결 사항을 확인합니다. |
| 작업 실행 | `task-execute`, `task-queue` | 한 작업을 실행하거나 여러 작업을 순서대로 진행하고 나중에 재개할 수 있도록 진행 상황을 저장합니다. |
| 여러 작업에 공통 요건 적용 | `task-topic`, `agent-rules`, `agent-sops` | 장기 명세, 지속적으로 적용할 규칙, 상황별 절차를 관리합니다. |
| 변경 사항 검토 | `task-review` | 파일을 수정하지 않고 문제를 보고합니다. |

작업 워크플로는 계획 작성, 단일 결과 실행, 여러 결과 조율을 지원합니다. 기본 확인 모드는 본격적인 구현 전에 목표를 보여 줍니다. SOLO는 사용자가 허용한 범위 안에서 반복 확인을 줄입니다. 검토 수준은 위험에 따라 정합니다. 복잡하거나 위험이 높은 작업은 격리된 하위 에이전트를 사용할 수 있으면 독립 검토를 거칩니다. 사용할 수 없으면 자동 검토를 생략한 이유를 기록하고 알립니다. 자체 점검, 최종 검증, 명시적으로 요청한 검토는 여전히 필수입니다.

## Session Guard · Pi에서 CSV 내보내기 감독하기

Pi에서 CSL Agent Kit의 Guard 확장 기능을 불러오고 `/guard`로 패널을 엽니다. 처음 만들 때 Enter를 누르면 기본 이름 `supervisor`가 적용됩니다. 채팅에서 목표를 설명하세요.

> CSV 내보내기를 감독해 주세요. 열 이름이 합의한 목록과 일치하는지, 쉼표가 포함된 값이 한 열에 유지되는지 확인하세요. 게시 전에는 제 승인을 받으세요.

완료 조건을 확인한 다음 패널에서 `/start`를 실행하세요. `/check`로 지시를 보내지 않고 최신 결과를 볼 수 있습니다. 승인이 필요하면 기본 세션으로 돌아가 결정하세요.

![CSV 검사 두 건 중 한 건이 완료되고 에이전트가 출력을 확인하는 화면](../../assets/guard-preview.png)

*모의 데이터를 사용한 디자인 미리보기입니다. 열 이름은 일치하지만 쉼표가 포함된 값은 출력 예시로 확인해야 합니다.*

<details>
<summary>Guard의 결과 검증 및 중단 처리 방식</summary>

기본 에이전트가 한 차례 작업을 마치거나 확인 시간이 되면 Guard가 공개된 결과를 검토합니다. 기본 에이전트가 대기 중이면 승인된 다음 작업을 요청할 수 있습니다. 실제 작업은 기본 에이전트가 수행합니다.

각 완료 조건에는 증거가 필요합니다. 진행 보고만으로는 완료할 수 없습니다. 일시적인 장애는 나중에 다시 확인할 수 있습니다. 승인이 필요하면 기다리며 전달 여부가 불분명한 지시는 자동으로 다시 보내지 않습니다.

![도구 결과, 승인 요청, 오류 및 재시도 예시](../../assets/guard-activity.png)

*`/guard-preview`의 모의 이벤트입니다. 미리보기는 화면에 표시된 도구를 실행하지 않습니다.*

</details>

Pi 패널에는 Rex가 필요하지 않습니다. 별도 터미널 창에만 Rex가 필요합니다. 기본 세션이 종료되면 감독도 중지됩니다. [Session Guard 가이드(중국어)](../../../pi/GUARDS.md)

## 스킬 목록

현재 소스의 [skills/meta](../../../skills/meta/)에는 15개 스킬이 포함되어 있습니다. 이름을 클릭하면 해당 `SKILL.md`가 열립니다.

| 분류 | 스킬 |
| --- | --- |
| 작업과 주제 | [task](../../../skills/meta/task/SKILL.md), [task-execute](../../../skills/meta/task-execute/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md), [task-plan](../../../skills/meta/task-plan/SKILL.md), [task-queue](../../../skills/meta/task-queue/SKILL.md), [task-review](../../../skills/meta/task-review/SKILL.md), [task-topic](../../../skills/meta/task-topic/SKILL.md) |
| 에이전트 도구 | [agent-guard](../../../skills/meta/agent-guard/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-migration](../../../skills/meta/agent-migration/SKILL.md), [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md) |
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

사용자 데이터 경로의 기본값은 `~/.csl-agent-kit/`이며 `CSL_AGENT_KIT_HOME`으로 바꿀 수 있습니다. 프로젝트 데이터의 목표 경로는 `.csl-agent-kit/`입니다. 기존 작업 공간의 데이터를 옮기기 전에 설치된 읽기·쓰기 구성 요소의 지원 범위를 확인하고 `agent-migration`으로 명시적으로 이전하세요.

자세한 내용은 [설정 가이드](../../../docs/guide.md)와 [저장소 명세](../../../docs/storage.md)를 참고하세요.

## 지원 범위와 제한

- `archive`는 현재 Pi 세션에서 선택한 메시지를 저장합니다. `agent-guard`에는 Pi Guard 확장 기능이 필요합니다.
- 업데이트한 뒤 호스트 지침에 따라 다시 로드하세요. 이미 실행 중인 세션은 캐시된 스킬이나 확장 기능을 계속 사용할 수 있습니다.
- 모델과 외부 서비스에는 별도 인증 정보나 할당량이 필요할 수 있습니다. 설치만으로 접근 권한이 부여되지는 않습니다.
- 언어 전환은 프로젝트 README에 적용됩니다. 소프트웨어 화면과 참조 문서에서 사용할 수 있는 언어는 다를 수 있습니다.
- 저장소에 [공유 이미지](../../../docs/assets/social-preview.png)와 [편집 가능한 SVG](../../../docs/assets/social-preview.svg)가 있습니다. GitHub 저장소는 현재 기본 공유 미리보기를 사용합니다.

## 문서

| 하려는 작업 | 참고할 문서 |
| --- | --- |
| 설치 방식 선택, 규칙 설정, Pi 확장 기능 사용 | [설정 가이드](../../../docs/guide.md) |
| 데이터 위치와 마이그레이션 제한 확인 | [저장소 명세](../../../docs/storage.md) |
| 장기 주제 및 공유 명세 관리 | [Topic 명세](../../../skills/meta/task-topic/references/topic-contract.md) |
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
