<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="Логотип CSL Agent Kit в форме буквы C, соединяющий навыки и рабочие процессы">

# CSL Agent Kit

**Нативный фреймворк агентов для Pi.**

Работает только в Pi. Управляйте задачами, субагентами, проверками, памятью, правилами и сеансами.

[![Версия в npm](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 или новее](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![Лицензия MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](https://pi.dev/)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[Быстрый старт](#быстрый-старт) · [Каталог навыков](#каталог-навыков) · [Руководство по настройке](../../../docs/guide.md) · [Сообщить о проблеме](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · [简体中文](../zh-CN/README.md) · [繁體中文](../zh-TW/README.md) · [日本語](../ja/README.md) · [한국어](../ko/README.md) · [Deutsch](../de/README.md) · [Français](../fr/README.md) · [Español](../es/README.md) · [Português (Brasil)](../pt-BR/README.md) · **Русский**

</div>

## Примеры использования

```text
Используй task-plan, чтобы составить план реализации этого изменения. Пока не меняй код продукта.
Проверь текущие изменения с помощью task-review и сообщи о проблемах, не редактируя файлы.
Покажи с помощью agent-rules правила, которые действуют в этом проекте.
```

Это примеры запросов. Ответы генерируют среда и модель. Ниже показан вывод справки CLI без цвета и уведомления об обновлении.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]

Run "csl-agent-kit install --help" for details.
```

## Быстрый старт

Сначала установите Pi. Для CLI требуется Node.js 18 или новее.

Сначала просмотрите план установки.

```bash
npx @ssbun/csl-agent-kit install --dry-run
```

Установите пакет напрямую в Pi.

```bash
pi install npm:@ssbun/csl-agent-kit
```

Выполните `/reload` в Pi и попробуйте `/skill:task`.

Если вы часто используете CLI, установите её глобально.

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

Версии npm-пакета и текущего исходного кода могут различаться. Значок показывает опубликованную версию npm. Для описанных здесь функций может понадобиться более свежая копия исходного кода. Изменения перечислены в [CHANGELOG](../../../CHANGELOG.md).

Основные навыки работают без CSL Skills. Дополнительные навыки для разработки и отдельных областей устанавливаются по инструкции в этом репозитории. Его установщику требуется Node.js 22.18 или новее, а для Pi также нужен Pi CLI. [Инструкция по установке (на китайском языке)](../../guide.md#源码检出与技能安装)

## Возможности

| Ситуация | Инструменты | Результат |
| --- | --- | --- |
| Планирование изменений | `task-plan`, `task-grill` | Определите ожидаемый результат и уточните открытые вопросы до изменения кода. |
| Выполнение задач | `task-execute`, `task-queue` | Выполните одну задачу или несколько по очереди. Сохраните ход работы, чтобы продолжить позже. |
| Применить общие требования к нескольким задачам | `task-topic`, `agent-rules`, `agent-sops` | Поддерживайте долгосрочные спецификации, постоянные правила и процедуры для отдельных ситуаций. |
| Проверка изменений | `task-review` | Получите замечания без изменения файлов. |

Рабочий процесс позволяет подготовить план, выполнить один результат или скоординировать несколько результатов. В режиме подтверждения по умолчанию цель показывается до начала существенных изменений. SOLO сокращает повторные подтверждения в рамках разрешения пользователя. Глубина ревью зависит от риска. Для сложных или рискованных задач проводится независимое ревью, если среда поддерживает изолированных субагентов. Иначе агент фиксирует пропуск автоматического ревью и сообщает о нём. Самопроверка, итоговая проверка и явно запрошенное ревью остаются обязательными.

## Session Guard

`/guard` · Activity · Guard Instructions · [Руководство по Session Guard (на китайском языке)](../../../pi/GUARDS.md)

## Каталог навыков

В текущем исходном коде каталог [skills/meta](../../../skills/meta/) содержит 15 навыков. Каждая ссылка открывает соответствующий файл `SKILL.md`.

| Категория | Навыки |
| --- | --- |
| Задачи и темы | [task](../../../skills/meta/task/SKILL.md), [task-execute](../../../skills/meta/task-execute/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md), [task-plan](../../../skills/meta/task-plan/SKILL.md), [task-queue](../../../skills/meta/task-queue/SKILL.md), [task-review](../../../skills/meta/task-review/SKILL.md), [task-topic](../../../skills/meta/task-topic/SKILL.md) |
| Инструменты агента | [agent-guard](../../../skills/meta/agent-guard/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-migration](../../../skills/meta/agent-migration/SKILL.md), [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md) |
| Утилиты | [archive](../../../skills/meta/archive/SKILL.md) |

[CSL Skills](https://github.com/SSBun/csl-skills#readme) содержит 14 отдельно устанавливаемых навыков, включая `repo-map`, `bug-fix` и `git-conflict`. Встроенный хук коммита удалён. Навык `commit-guard` из этой коллекции по-прежнему можно запустить вручную. **Частный репозиторий. Требуется разрешение на доступ**.

## Основные настройки

После загрузки расширений в Pi используйте эти команды.

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings` задаёт модель для ревью, уровень рассуждений и способ подтверждения задач. По умолчанию модель и уровень наследуются от родительского сеанса. `solo` сохраняет настройку для текущего проекта. `inherit` удаляет настройку проекта. Для этих команд Pi нужны расширения.

Каталог пользовательских данных по умолчанию — `~/.csl-agent-kit/`. Чтобы изменить его, задайте `CSL_AGENT_KIT_HOME`. Целевая схема хранения данных проекта использует корень `.csl-agent-kit/`. Перед переносом данных из старой рабочей области проверьте поддержку у установленных компонентов чтения и записи, затем явно запустите миграцию через `agent-migration`.

См. [руководство по настройке](../../../docs/guide.md) и [спецификацию хранения](../../../docs/storage.md).

## Поддержка и ограничения

- `archive` сохраняет выбранные сообщения текущего сеанса Pi. Для `agent-guard` нужно расширение Guard для Pi.
- После обновления перезагрузите среду по её инструкции. В уже открытом сеансе могут сохраниться кешированные навыки или расширения.
- Для моделей и внешних сервисов могут потребоваться отдельные учётные данные или квоты. Установка не даёт права доступа.
- Переключатель языка относится к README проекта. Языки интерфейса и справочных документов могут отличаться.
- В репозитории есть [изображение для публикаций](../../../docs/assets/social-preview.png) и его [редактируемый SVG](../../../docs/assets/social-preview.svg). GitHub пока показывает стандартное изображение для ссылок на репозиторий.

## Документация

| Цель | Где посмотреть |
| --- | --- |
| Выбрать способ установки, настроить правила или использовать расширения Pi | [Руководство по настройке](../../../docs/guide.md) |
| Разобраться в расположении данных и ограничениях миграции | [Спецификация хранения](../../../docs/storage.md) |
| Управлять долгосрочными темами и общими спецификациями | [Спецификация Topic](../../../skills/meta/task-topic/references/topic-contract.md) |
| Создавать хуки автоматизации или управлять ими | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [Описание проекта](../../../docs/rfcs/agent-hooks.md) |
| Проверить источники сторонних навыков и изменения в исходных проектах | [Процедура интеграции сторонних навыков](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| Посмотреть изменения | [CHANGELOG](../../../CHANGELOG.md) |

## Разработка и участие

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --dry-run --json
```

Эти команды проверяют синтаксис CLI и показывают план установки. Интеграции при этом не устанавливаются. Для локальной разработки выполните `npm link`, а затем запустите установщик. Для Pi можно выполнить `pi install .` из корня репозитория.

[Процесс CI](../../../.github/workflows/validate.yml) проверяет CLI на Node.js 18 и 20 и запускает полную проверку на Node.js 22.19.0. Команда `npm run check` включает набор тестов. Значок ведёт к текущему состоянию CI на GitHub.

Сообщайте о проблемах в [Issues](https://github.com/SSBun/csl-agent-kit/issues). Укажите среду, версию, шаги воспроизведения и вывод без конфиденциальных данных. Приветствуются pull requests. При изменении пакета навыков соблюдайте [AGENTS.md](../../../AGENTS.md) и запускайте соответствующую проверку качества. Материалы проекта хранятся в виде редактируемых SVG и не содержат графики сторонних брендов.

## Лицензия

[MIT](../../../LICENSE) · © 2026 CSL. Источник и условия лицензии каждого импортированного навыка указаны в его файле `.repository.json` и лицензионных файлах.
