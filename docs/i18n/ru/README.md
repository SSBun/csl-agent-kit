<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="Логотип CSL Agent Kit в форме буквы C, соединяющий навыки и рабочие процессы">

# CSL Agent Kit

**Добавьте навыки, правила и управление задачами в своего агента для программирования.**

Персональный набор инструментов для Claude Code, Codex, Cursor и Pi. Используйте отдельные навыки или установите управление задачами, правила, стандартные операционные процедуры (SOP) и расширения Pi.

[![Версия в npm](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 или новее](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![Лицензия MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Claude Code](https://img.shields.io/badge/Claude_Code-Integration-D97757?style=flat-square&logo=claude&logoColor=white)](#выбор-среды)
[![Codex](https://img.shields.io/badge/Codex-Integration-412991?style=flat-square)](#выбор-среды)
[![Cursor](https://img.shields.io/badge/Cursor-Integration-181717?style=flat-square)](#выбор-среды)
[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](#выбор-среды)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[Быстрый старт](#быстрый-старт) · [Выбор среды](#выбор-среды) · [Каталог навыков](#каталог-навыков) · [Руководство по настройке](../../../docs/guide.md) · [Сообщить о проблеме](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · [简体中文](../zh-CN/README.md) · [繁體中文](../zh-TW/README.md) · [日本語](../ja/README.md) · [한국어](../ko/README.md) · [Deutsch](../de/README.md) · [Français](../fr/README.md) · [Español](../es/README.md) · [Português (Brasil)](../pt-BR/README.md) · **Русский**

</div>

## Примеры использования

После установки опишите нужное действие агенту с поддержкой навыков или вызовите навык по имени.

```text
Используй repo-map, чтобы найти точки входа, основные модули и связи вызовов в этом репозитории.
Используй bug-fix, чтобы найти и устранить причину этого исключения.
Используй task-plan, чтобы составить план реализации этого изменения. Пока не меняй код продукта.
```

Это примеры запросов. Ответы генерируют среда и модель. Ниже показан вывод справки CLI без цвета и уведомления об обновлении.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]
  csl-agent-kit memory <command> [options]

Run "csl-agent-kit install --help" or "csl-agent-kit memory --help" for details.
```

## Быстрый старт

Для CLI требуется **Node.js 18 или новее**. Установите агента отдельно. Для расширений Pi нужна совместимая среда Pi. Поддержка отдельных расширений зависит от среды.

Сначала просмотрите план установки.

```bash
npx @ssbun/csl-agent-kit install --all --dry-run
```

Выбрав цель, запустите интерактивную установку.

```bash
npx @ssbun/csl-agent-kit install
```

Установщик предлагает локальный плагин Cursor, плагин Codex и пакет Pi. Он может создавать или изменять интеграции, ссылки и регистрации, а также выполнять команды среды. Параметр `--dry-run` только показывает план. Выбор сохраняется в каталоге пользовательских данных и подставляется при следующем запуске. После установки перезагрузите среду согласно её инструкции и попробуйте навык из примеров выше.

Если вы часто используете CLI, установите её глобально.

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

Версии npm-пакета и текущего исходного кода могут различаться. Значок показывает опубликованную версию npm. Для описанных здесь функций может понадобиться более свежая копия исходного кода. Изменения перечислены в [CHANGELOG](../../../CHANGELOG.md).

## Выбор среды

| Среда | Установка | Использование и ограничения |
| --- | --- | --- |
| Claude Code | Команды каталога плагинов ниже | Навыки вызываются через `/csl:<skill-name>`. Поддерживаются хуки жизненного цикла. |
| Codex | `csl-agent-kit install --target codex-plugin` | Устанавливает плагин из корня репозитория с общими навыками и хуками жизненного цикла. |
| Cursor | `csl-agent-kit install --target cursor` | После установки выполните `Developer: Reload Window`. Эта интеграция не поддерживает внедрение контекста запроса. |
| Pi | `csl-agent-kit install --target pi` | Встроенная команда вызова — `/skill:<skill-name>`. Расширения добавляют псевдонимы команд, передачу контекста и панель настроек. |

Установите плагин для Claude Code через каталог плагинов этой среды.

```text
/plugin marketplace add SSBun/csl-agent-kit
/plugin install csl@SSBun-csl-agent-kit
```

Чтобы установить только навыки, воспользуйтесь отдельной [Agent Skills CLI](https://skills.sh/).

```bash
npx skills add SSBun/csl-agent-kit --list
npx skills add SSBun/csl-agent-kit --skill repo-map -a codex -g -y
```

Замените `-a codex` параметром вашей среды, например `-a cursor`. Этот способ устанавливает только навыки. Для хуков и расширений Pi отдельно установите полный плагин. Храните одну копию каждого навыка, чтобы среда загружала нужную версию. Другие варианты установки описаны в [руководстве по настройке](../../../docs/guide.md#安装选项).

## Возможности

| Ситуация | Инструменты | Результат |
| --- | --- | --- |
| Изучить незнакомый репозиторий или найти причину сбоя | `repo-map`, `bug-fix`, `git-conflict` | Используйте точки входа, вызовы и сведения об ошибках, чтобы понять код или устранить проблему. |
| Прервать работу и вернуться к ней позже | `task`, `task-plan`, `task-queue` | Сохраняйте цели, прогресс, доказательства и сведения для возобновления в записях задач. |
| Применить общие требования к нескольким задачам | `topic`, `agent-rules`, `agent-sops` | Поддерживайте долгосрочные спецификации, постоянные правила и процедуры для отдельных ситуаций. |
| Повторно использовать знания в разных задачах | `agent-memory` | Читайте актуальные знания в пользовательских и проектных файлах Markdown. Pi может обновлять их в фоновом режиме. |
| Проверить и подготовить навыки к поставке | `task-review`, `skill-quality`, `commit-guard` | Проверяйте результаты и запускайте детерминированные проверки пакетов навыков. Временные комментарии ревью можно держать вне коммитов. |

Рабочий процесс позволяет подготовить план, выполнить один результат или скоординировать несколько результатов. В режиме подтверждения по умолчанию цель показывается до начала существенных изменений. SOLO сокращает повторные подтверждения в рамках разрешения пользователя. Глубина ревью зависит от риска. Сложная или рискованная работа требует независимого ревью и среды с поддержкой субагентов.

## Каталог навыков

Общие навыки следуют открытому стандарту [Agent Skills](https://agentskills.io). Среда находит активные навыки по файлам `SKILL.md` в конечных каталогах внутри [skills](../../../skills/). Способ вызова зависит от среды.

| Категория | Навыки |
| --- | --- |
| Понимание и объяснение | [repo-map](../../../skills/dev/repo-map/SKILL.md), [project-index](../../../skills/dev/project-index/SKILL.md), [tldr](../../../skills/dev/tldr/SKILL.md), [align](../../../skills/dev/align/SKILL.md), [eli5](../../../skills/dev/eli5/SKILL.md) |
| Разработка и совместная работа | [brainstorming](../../../skills/dev/brainstorming/SKILL.md), [bug-fix](../../../skills/dev/bug-fix/SKILL.md), [git-conflict](../../../skills/dev/git-conflict/SKILL.md), [code-inline-review](../../../skills/dev/code-inline-review/SKILL.md), [commit-guard](../../../skills/dev/commit-guard/SKILL.md) |
| Задачи и темы | [task](../../../skills/meta/task/SKILL.md), [task-plan](../../../skills/meta/task-plan/SKILL.md), [task-queue](../../../skills/meta/task-queue/SKILL.md), [task-review](../../../skills/meta/task-review/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md), [topic](../../../skills/meta/topic/SKILL.md) |
| Правила и данные | [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-migration](../../../skills/meta/agent-migration/SKILL.md), [archive](../../../skills/meta/archive/SKILL.md), [skill-quality](../../../skills/meta/skill-quality/SKILL.md) |
| Графика и дизайн | [beautiful-mermaid](../../../skills/dev/beautiful-mermaid/SKILL.md), [create-app-icon](../../../skills/domain/create-app-icon/SKILL.md), [figma-describe](../../../skills/domain/figma-describe/SKILL.md) |
| Внутренние процессы | [venom-cli](../../../skills/domain/venom-cli/SKILL.md), [yunxiao](../../../skills/domain/yunxiao/SKILL.md) — Для этих навыков нужны инструменты, учётные записи и разрешения Zhihu. |

`code-inline-review` добавляет временные комментарии ревью в исходный код по запросу. `archive` сохраняет выбранный диапазон видимых сообщений текущего сеанса Pi. `deliberate`, `adversarial-review`, `analyze-project`, `release` и `zhihu` перечислены в [архиве](../../../deprecated/README.md). Архивные реализации `deliberate` и `adversarial-review` пока не вошли в `main`. Обычный навык `task-review` по-прежнему доступен.

Для отдельного навыка `task-execute` и имени `task-topic` нужна копия кода с обновлённым процессом работы с задачами. В каталоге ссылки ведут на текущие навыки в `main`.

## Основные настройки

После загрузки расширений в Pi используйте эти команды.

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings` задаёт модель для ревью, уровень рассуждений и способ подтверждения задач. По умолчанию модель и уровень наследуются от родительского сеанса. `solo` сохраняет настройку для текущего проекта. `inherit` удаляет настройку проекта. Для этих команд Pi нужны расширения.

Чтобы использовать Session Guard, загрузите в Pi расширение Guard из CSL Agent Kit. `/guard create` запускает Guard с отдельным демоном, сеансом и таймером. `/guard` открывает меню выбора. Guard делит панель с задачами и темами. В первой версии терминал открывается в Rex. Порядок работы, жизненный цикл и ограничения описаны в [руководстве по Session Guard](../../../pi/GUARDS.md).

Каталог пользовательских данных по умолчанию — `~/.csl-agent-kit/`. Чтобы изменить его, задайте `CSL_AGENT_KIT_HOME`. Целевая схема хранения данных проекта использует корень `.csl-agent-kit/`. Перед переносом данных из старой рабочей области проверьте поддержку у установленных компонентов чтения и записи, затем явно запустите миграцию через `agent-migration`. Старые форматы Memory доступны только для чтения и требуют явного обновления. Memory не импортирует старые Context/Lessons автоматически и не создаёт архивные резервные копии.

См. [руководство по настройке](../../../docs/guide.md), [спецификацию хранения](../../../docs/storage.md) и [документацию Memory](../../../docs/memory.md).

## Поддержка и ограничения

- Это персональный набор с навыками общего назначения и внутренними процессами. Выбирайте навыки, которые подходят для вашей работы.
- Поддержка контекста, команд и инструментов зависит от среды. Pi поддерживает фоновое обслуживание памяти сеансов.
- После обновления перезагрузите среду по её инструкции. В уже открытом сеансе могут сохраниться кешированные навыки или расширения.
- Для моделей, генерации изображений, дизайнерских платформ и внутренних процессов могут понадобиться отдельные данные для входа, сервисы или квоты. Установка сама по себе не предоставляет этот доступ.
- Переключатель языка относится к README проекта. Языки интерфейса и справочных документов могут отличаться.
- В репозитории есть [изображение для публикаций](../../../docs/assets/social-preview.png) и его [редактируемый SVG](../../../docs/assets/social-preview.svg). GitHub пока показывает стандартное изображение для ссылок на репозиторий.

## Документация

| Цель | Где посмотреть |
| --- | --- |
| Выбрать способ установки, настроить правила или использовать расширения Pi | [Руководство по настройке](../../../docs/guide.md) |
| Разобраться в расположении данных и ограничениях миграции | [Спецификация хранения](../../../docs/storage.md) |
| Найти знания, настроить обслуживание или обновить старую библиотеку Memory | [Memory](../../../docs/memory.md) |
| Управлять долгосрочными темами и общими спецификациями | [Спецификация Topic](../../../skills/meta/topic/references/topic-contract.md) |
| Создавать хуки автоматизации или управлять ими | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [Описание проекта](../../../docs/rfcs/agent-hooks.md) |
| Проверить источники сторонних навыков и изменения в исходных проектах | [Процедура интеграции сторонних навыков](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| Посмотреть изменения | [CHANGELOG](../../../CHANGELOG.md) |

## Разработка и участие

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --all --dry-run --json
```

Эти команды проверяют синтаксис CLI и показывают план установки. Интеграции при этом не устанавливаются. Для локальной разработки выполните `npm link`, а затем запустите установщик. Для Pi можно выполнить `pi install .` из корня репозитория.

[Процесс CI](../../../.github/workflows/validate.yml) проверяет CLI на Node.js 18 и 20 и запускает полную проверку на Node.js 22.19.0. Команда `npm run check` включает набор тестов. Значок ведёт к текущему состоянию CI на GitHub.

Сообщайте о проблемах в [Issues](https://github.com/SSBun/csl-agent-kit/issues). Укажите среду, версию, шаги воспроизведения и вывод без конфиденциальных данных. Приветствуются pull requests. При изменении пакета навыков соблюдайте [AGENTS.md](../../../AGENTS.md) и запускайте соответствующую проверку качества. Материалы проекта хранятся в виде редактируемых SVG и не содержат графики сторонних брендов.

## Лицензия

[MIT](../../../LICENSE) · © 2026 CSL. Источник и условия лицензии каждого импортированного навыка указаны в его файле `.repository.json` и лицензионных файлах.
