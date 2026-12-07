<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="C-förmiges CSL Agent Kit-Logo, das Skills und Arbeitsabläufe verbindet">

# CSL Agent Kit

**Skills, Regeln und Aufgabenabläufe für deinen Coding-Agenten.**

Ein persönliches Agenten-Toolkit für Claude Code, Codex, Cursor und Pi. Du kannst einzelne Skills nutzen oder Aufgabenverwaltung, Regeln, Standardarbeitsanweisungen (SOPs) und Pi-Erweiterungen installieren.

[![npm-Version](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 oder neuer](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![Lizenz MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Claude Code](https://img.shields.io/badge/Claude_Code-Integration-D97757?style=flat-square&logo=claude&logoColor=white)](#host-auswählen)
[![Codex](https://img.shields.io/badge/Codex-Integration-412991?style=flat-square)](#host-auswählen)
[![Cursor](https://img.shields.io/badge/Cursor-Integration-181717?style=flat-square)](#host-auswählen)
[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](#host-auswählen)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[Schnellstart](#schnellstart) · [Host auswählen](#host-auswählen) · [Skill-Katalog](#skill-katalog) · [Konfigurationsleitfaden](../../../docs/guide.md) · [Problem melden](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · [简体中文](../zh-CN/README.md) · [繁體中文](../zh-TW/README.md) · [日本語](../ja/README.md) · [한국어](../ko/README.md) · **Deutsch** · [Français](../fr/README.md) · [Español](../es/README.md) · [Português (Brasil)](../pt-BR/README.md) · [Русский](../ru/README.md)

</div>

## Anwendungsbeispiele

Beschreibe nach der Installation den gewünschten Auftrag in einem Agenten mit Skill-Unterstützung oder rufe einen Skill namentlich auf.

```text
Nutze repo-map, um die Einstiegspunkte, Kernmodule und Aufrufbeziehungen dieses Repositorys zu finden.
Nutze bug-fix, um die Ursache dieser Ausnahme zu finden und zu beheben.
Erstelle mit task-plan einen Plan für diese Änderung. Lass den Produktcode vorerst unverändert.
```

Dies sind Beispielanfragen. Die Antworten erzeugen der Host und das Modell. Die folgende CLI-Hilfe wird ohne Farben und Updatehinweis gezeigt.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]
  csl-agent-kit memory <command> [options]

Run "csl-agent-kit install --help" or "csl-agent-kit memory --help" for details.
```

## Schnellstart

Die CLI benötigt **Node.js 18 oder neuer**. Installiere den Agenten separat. Die Pi-Erweiterungen benötigen eine kompatible Pi-Umgebung. Welche Erweiterung unterstützt wird, hängt von der jeweiligen Umgebung ab.

Prüfe zunächst die Installationsvorschau.

```bash
npx @ssbun/csl-agent-kit install --all --dry-run
```

Wenn das Ziel feststeht, starte die interaktive Installation.

```bash
npx @ssbun/csl-agent-kit install
```

Das Installationsprogramm bietet ein lokales Cursor-Plugin, ein Codex-Plugin und ein Pi-Paket an. Es kann Integrationen, Links und Registrierungen anlegen oder aktualisieren sowie Host-Befehle ausführen. `--dry-run` zeigt nur den Plan. Die Auswahl wird im Benutzerdatenverzeichnis gespeichert und beim nächsten Start vorausgewählt. Lade den Host nach dessen Anleitung neu und probiere einen der Skills oben aus.

Wenn du die CLI regelmäßig nutzt, kannst du sie global installieren.

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

Das npm-Paket und der aktuelle Quellcode können unterschiedliche Versionen haben. Das Badge zeigt die auf npm veröffentlichte Version. Für hier beschriebene Funktionen kann ein neuerer Stand des Quellcodes erforderlich sein. Änderungen stehen im [CHANGELOG](../../../CHANGELOG.md).

## Host auswählen

| Host | Installation | Nutzung und Einschränkungen |
| --- | --- | --- |
| Claude Code | Marketplace-Befehle unten | Ruft Skills mit `/csl:<skill-name>` auf und unterstützt Lifecycle-Hooks. |
| Codex | `csl-agent-kit install --target codex-plugin` | Installiert das Plugin aus dem Stammverzeichnis des Repositorys mit gemeinsamen Skills und Lifecycle-Hooks. |
| Cursor | `csl-agent-kit install --target cursor` | Führe nach der Installation `Developer: Reload Window` aus. Die Integration fügt keinen Prompt-Kontext hinzu. |
| Pi | `csl-agent-kit install --target pi` | Skills lassen sich nativ mit `/skill:<skill-name>` aufrufen. Die Erweiterungen ergänzen Befehlsaliasse, eine Kontextbrücke und ein Einstellungsfenster. |

Installiere das Plugin für Claude Code über dessen Plugin-Marketplace.

```text
/plugin marketplace add SSBun/csl-agent-kit
/plugin install csl@SSBun-csl-agent-kit
```

Für eine reine Skill-Installation verwende die eigenständige [Agent Skills CLI](https://skills.sh/).

```bash
npx skills add SSBun/csl-agent-kit --list
npx skills add SSBun/csl-agent-kit --skill repo-map -a codex -g -y
```

Ersetze `-a codex` durch die Option für deinen Host, etwa `-a cursor`. Diese Methode installiert nur Skills. Für Hooks und Pi-Erweiterungen installiere das vollständige Plugin separat. Behalte pro Skill eine Kopie, damit der Host die gewünschte Version lädt. Weitere Optionen stehen im [Konfigurationsleitfaden](../../../docs/guide.md#安装选项).

## Einsatzmöglichkeiten

| Situation | Funktionen | Ergebnis |
| --- | --- | --- |
| Ein unbekanntes Repository erkunden oder einen Fehler untersuchen | `repo-map`, `bug-fix`, `git-conflict` | Einstiegspunkte, Aufrufe und Fehlerdaten helfen, den Code zu verstehen oder einen Fehler zu beheben. |
| Arbeit unterbrechen und später fortsetzen | `task`, `task-plan`, `task-queue` | Ziele, Fortschritt, Nachweise und Hinweise zum Fortsetzen bleiben im Aufgabenprotokoll erhalten. |
| Gemeinsame Anforderungen auf mehrere Aufgaben anwenden | `topic`, `agent-rules`, `agent-sops` | Pflege dauerhafte Spezifikationen und Regeln sowie Verfahren für bestimmte Situationen. |
| Wissen in mehreren Aufgaben nutzen | `agent-memory` | Lies aktuelles Wissen aus Markdown-Dateien für Benutzer und Projekte. In Pi kann es im Hintergrund gepflegt werden. |
| Skills prüfen und bereitstellen | `task-review`, `skill-quality`, `commit-guard` | Prüfe Ergebnisse und Skill-Pakete mit reproduzierbaren Prüfungen. Halte vorläufige Review-Kommentare aus Commits heraus. |

Der Aufgabenablauf unterstützt die Planung, die Arbeit an einem Ergebnis und die Koordination mehrerer Ergebnisse. Im voreingestellten Bestätigungsmodus wird das Ziel vor aufwendigerer Umsetzung angezeigt. SOLO reduziert wiederholte Rückfragen im Rahmen der Benutzerfreigabe. Die Prüfung richtet sich nach dem Risiko. Komplexe oder riskante Arbeit erfordert ein unabhängiges Review und einen Host mit Subagenten-Unterstützung.

## Skill-Katalog

Gemeinsame Skills folgen dem offenen [Agent Skills](https://agentskills.io)-Standard. Der Host findet aktive Skills anhand von `SKILL.md` in den untersten Verzeichnissen unter [skills](../../../skills/). Der Aufruf hängt vom Host ab.

| Kategorie | Skills |
| --- | --- |
| Verstehen und Erklären | [repo-map](../../../skills/dev/repo-map/SKILL.md), [project-index](../../../skills/dev/project-index/SKILL.md), [tldr](../../../skills/dev/tldr/SKILL.md), [align](../../../skills/dev/align/SKILL.md), [eli5](../../../skills/dev/eli5/SKILL.md) |
| Entwicklung und Zusammenarbeit | [brainstorming](../../../skills/dev/brainstorming/SKILL.md), [bug-fix](../../../skills/dev/bug-fix/SKILL.md), [git-conflict](../../../skills/dev/git-conflict/SKILL.md), [code-inline-review](../../../skills/dev/code-inline-review/SKILL.md), [commit-guard](../../../skills/dev/commit-guard/SKILL.md) |
| Aufgaben und Themen | [task](../../../skills/meta/task/SKILL.md), [task-plan](../../../skills/meta/task-plan/SKILL.md), [task-queue](../../../skills/meta/task-queue/SKILL.md), [task-review](../../../skills/meta/task-review/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md), [topic](../../../skills/meta/topic/SKILL.md) |
| Regeln und Daten | [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-migration](../../../skills/meta/agent-migration/SKILL.md), [archive](../../../skills/meta/archive/SKILL.md), [skill-quality](../../../skills/meta/skill-quality/SKILL.md) |
| Grafik und Design | [beautiful-mermaid](../../../skills/dev/beautiful-mermaid/SKILL.md), [create-app-icon](../../../skills/domain/create-app-icon/SKILL.md), [figma-describe](../../../skills/domain/figma-describe/SKILL.md) |
| Interne Abläufe | [venom-cli](../../../skills/domain/venom-cli/SKILL.md), [yunxiao](../../../skills/domain/yunxiao/SKILL.md) — Diese Skills benötigen Werkzeuge, Konten und Berechtigungen von Zhihu. |

`code-inline-review` fügt vorläufige Review-Kommentare im Quellcode nur auf Anfrage hinzu. `archive` speichert einen ausgewählten Bereich sichtbarer Nachrichten aus der aktuellen Pi-Sitzung. `deliberate`, `adversarial-review`, `analyze-project`, `release` und `zhihu` stehen im [Archiv](../../../deprecated/README.md). Die archivierten Implementierungen von `deliberate` und `adversarial-review` fehlen noch auf `main`. Das reguläre `task-review` bleibt verfügbar.

Der separate Skill `task-execute` und der Name `task-topic` setzen einen Stand mit dem aktualisierten Aufgabenablauf voraus. Die Tabelle verlinkt die aktuellen Einträge auf `main`.

## Häufig verwendete Einstellungen

Verwende die folgenden Befehle in Pi, wenn die Erweiterungen geladen sind.

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

Mit `/csl-settings` stellst du Review-Modell, Denkniveau und Aufgabenbestätigung ein. Standardmäßig gelten Modell und Denkniveau der übergeordneten Sitzung. `solo` speichert die Einstellung im aktuellen Projekt. `inherit` entfernt die Projekteinstellung. Diese Pi-Befehle benötigen die Erweiterungen.

Für Session Guard muss Pi die Guard-Erweiterung aus CSL Agent Kit laden. Danach startet `/guard create` einen Guard mit eigenem Daemon, eigener Sitzung und eigenem Timer. `/guard` öffnet die Auswahl. Guards teilen sich ein Panel mit Aufgaben und Themen. In der ersten Version lässt sich das Terminal in Rex öffnen. Nutzung, Lebenszyklus und Support stehen im [Session Guard-Leitfaden](../../../pi/GUARDS.md).

Das Benutzerdatenverzeichnis ist standardmäßig `~/.csl-agent-kit/`. Es lässt sich über `CSL_AGENT_KIT_HOME` ändern. Projektbezogene Daten sind für `.csl-agent-kit/` vorgesehen. Prüfe vor dem Umzug eines älteren Arbeitsbereichs, welche Pfade die installierten Lese- und Schreibkomponenten unterstützen. Führe die Migration dann ausdrücklich mit `agent-migration` aus. Alte Memory-Formate sind schreibgeschützt und müssen ausdrücklich aktualisiert werden. Alte Context/Lessons werden nicht automatisch importiert, und es werden keine historischen Sicherungen erstellt.

Siehe [Konfigurationsleitfaden](../../../docs/guide.md), [Speicherspezifikation](../../../docs/storage.md) und [Memory-Dokumentation](../../../docs/memory.md).

## Support und Grenzen

- Das persönliche Toolkit enthält allgemeine Skills und interne Abläufe. Wähle die Skills aus, die zu deiner Arbeit passen.
- Kontexteinbindung, Befehle und Werkzeuge unterscheiden sich je nach Host. Pi unterstützt die Hintergrundpflege des Sitzungs-Memory.
- Lade den Host nach einem Update gemäß seiner Anleitung neu. In einer laufenden Sitzung können zwischengespeicherte Skills oder Erweiterungen weiterverwendet werden.
- Modelle, Bilderzeugung, Designplattformen und interne Abläufe können eigene Zugangsdaten, Dienste oder Kontingente erfordern. Die Installation erteilt keinen solchen Zugang.
- Die Sprachauswahl gilt für das Projekt-README. Die verfügbaren Sprachen der Oberfläche und der Referenzdokumente können abweichen.
- Das Repository enthält ein [Vorschaubild zum Teilen](../../../docs/assets/social-preview.png) mit [bearbeitbarer SVG-Datei](../../../docs/assets/social-preview.svg). Auf GitHub wird weiterhin das Standardvorschaubild angezeigt.

## Dokumentation

| Ziel | Dokumentation |
| --- | --- |
| Installationsart wählen, Regeln konfigurieren oder Pi-Erweiterungen verwenden | [Konfigurationsleitfaden](../../../docs/guide.md) |
| Datenpfade und Migrationsgrenzen verstehen | [Speicherspezifikation](../../../docs/storage.md) |
| Wissen finden, Hintergrundpflege konfigurieren oder ein altes Memory aktualisieren | [Memory](../../../docs/memory.md) |
| Dauerhafte Themen und gemeinsame Spezifikationen verwalten | [Topic-Spezifikation](../../../skills/meta/topic/references/topic-contract.md) |
| Automatisierungs-Hooks erstellen oder verwalten | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [Entwurfsdokument](../../../docs/rfcs/agent-hooks.md) |
| Quellen externer Skills und Änderungen in Upstream-Projekten prüfen | [Verfahren zur Integration externer Skills](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| Änderungen nachlesen | [CHANGELOG](../../../CHANGELOG.md) |

## Entwicklung und Beiträge

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --all --dry-run --json
```

Diese Befehle prüfen die CLI-Syntax und zeigen die Installationsvorschau. Dabei werden keine Host-Integrationen installiert. Für die lokale Entwicklung kannst du `npm link` und anschließend das Installationsprogramm ausführen. Für Pi kannst du im Stammverzeichnis des Repositorys `pi install .` ausführen.

Der [CI-Workflow](../../../.github/workflows/validate.yml) prüft die CLI unter Node.js 18 und 20 und führt unter Node.js 22.19.0 die vollständige Prüfung aus. `npm run check` enthält die Testsuite. Das Badge verweist auf den aktuellen Status der CI auf GitHub.

Melde Fehler über [Issues](https://github.com/SSBun/csl-agent-kit/issues). Gib Host, Version, Schritte zur Reproduktion und Ausgaben ohne vertrauliche Daten an. Pull Requests sind willkommen. Beachte bei Änderungen an Skill-Paketen [AGENTS.md](../../../AGENTS.md) und führe die zugehörige Qualitätsprüfung aus. Die Markengrafiken liegen als bearbeitbare SVG-Dateien im Repository und enthalten keine Grafiken fremder Marken.

## Lizenz

[MIT](../../../LICENSE) · © 2026 CSL. Quellen und Lizenzbedingungen importierter Skills stehen in der jeweiligen `.repository.json` und in den Lizenzdateien.
