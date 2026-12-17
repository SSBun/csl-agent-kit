<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="C-förmiges CSL Agent Kit-Logo, das Skills und Arbeitsabläufe verbindet">

# CSL Agent Kit

**Ein natives Agenten-Framework für Pi.**

Nur für Pi. Plane Aufgaben, koordiniere Subagenten und verwalte Reviews, Speicher, Regeln und Sitzungen.

[![npm-Version](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 oder neuer](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![Lizenz MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](https://pi.dev/)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[Schnellstart](#schnellstart) · [Skill-Katalog](#skill-katalog) · [Konfigurationsleitfaden](../../../docs/guide.md) · [Problem melden](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · [简体中文](../zh-CN/README.md) · [繁體中文](../zh-TW/README.md) · [日本語](../ja/README.md) · [한국어](../ko/README.md) · **Deutsch** · [Français](../fr/README.md) · [Español](../es/README.md) · [Português (Brasil)](../pt-BR/README.md) · [Русский](../ru/README.md)

</div>

## Anwendungsbeispiele

```text
Erstelle mit task-plan einen Plan für diese Änderung. Lass den Produktcode vorerst unverändert.
Prüfe mit task-review meine aktuellen Änderungen und melde Probleme, ohne Dateien zu bearbeiten.
Liste mit agent-rules die Regeln für dieses Projekt auf.
```

Dies sind Beispielanfragen. Die Antworten erzeugen der Host und das Modell. Die folgende CLI-Hilfe wird ohne Farben und Updatehinweis gezeigt.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]

Run "csl-agent-kit install --help" for details.
```

## Schnellstart

Installiere zuerst Pi. Die CLI benötigt Node.js 18 oder neuer.

Prüfe zunächst die Installationsvorschau.

```bash
npx @ssbun/csl-agent-kit install --dry-run
```

Installiere das Paket direkt in Pi.

```bash
pi install npm:@ssbun/csl-agent-kit
```

Führe in Pi `/reload` aus und probiere `/skill:task` aus.

Wenn du die CLI regelmäßig nutzt, kannst du sie global installieren.

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

Das npm-Paket und der aktuelle Quellcode können unterschiedliche Versionen haben. Das Badge zeigt die auf npm veröffentlichte Version. Für hier beschriebene Funktionen kann ein neuerer Stand des Quellcodes erforderlich sein. Änderungen stehen im [CHANGELOG](../../../CHANGELOG.md).

Die Kernfunktionen laufen ohne CSL Skills. Zusätzliche Skills für Entwicklung und Fachgebiete installierst du nach der Anleitung dort. Der separate Installer benötigt Node.js ab 22.18 und für Pi zusätzlich die Pi CLI. [Installationsanleitung (Chinesisch)](../../guide.md#源码检出与技能安装)

## Einsatzmöglichkeiten

| Situation | Funktionen | Ergebnis |
| --- | --- | --- |
| Änderung planen | `task-plan`, `task-grill` | Lege das Ziel fest und kläre offene Fragen, bevor du Code änderst. |
| Aufgaben ausführen | `task-execute`, `task-queue` | Bearbeite eine Aufgabe oder mehrere nacheinander. Speichere den Fortschritt, um später weiterzumachen. |
| Gemeinsame Anforderungen auf mehrere Aufgaben anwenden | `task-topic`, `agent-rules`, `agent-sops` | Pflege dauerhafte Spezifikationen und Regeln sowie Verfahren für bestimmte Situationen. |
| Änderungen prüfen | `task-review` | Erhalte Hinweise, ohne Dateien zu ändern. |

Der Aufgabenablauf unterstützt die Planung, die Arbeit an einem Ergebnis und die Koordination mehrerer Ergebnisse. Im voreingestellten Bestätigungsmodus wird das Ziel vor aufwendigerer Umsetzung angezeigt. SOLO reduziert wiederholte Rückfragen im Rahmen der Benutzerfreigabe. Die Prüfung richtet sich nach dem Risiko. Bei komplexen oder riskanten Aufgaben erfolgt ein unabhängiges Review, sofern der Host isolierte Subagenten unterstützt. Andernfalls dokumentiert und meldet der Agent das ausgelassene automatische Review. Selbstprüfung, Abschlussprüfung und ausdrücklich angeforderte Reviews bleiben Pflicht.

## Session Guard · Einen CSV-Export in Pi überwachen

Lade die Guard-Erweiterung aus CSL Agent Kit in Pi und öffne das Panel mit `/guard`. Drücke beim ersten Guard die Eingabetaste, um den Namen `supervisor` zu übernehmen. Beschreibe dann das Ziel im Chat.

> Überwache den CSV-Export. Prüfe, ob die Spaltennamen der vereinbarten Liste entsprechen und ein Wert mit Komma in einer einzigen Spalte bleibt. Frag mich vor der Veröffentlichung um Erlaubnis.

Bestätige die Kriterien und gib im Panel `/start` ein. Mit `/check` siehst du das letzte Ergebnis, ohne eine Anweisung zu senden. Wenn eine Freigabe erforderlich ist, entscheide in der Hauptsitzung.

![Eine von zwei CSV-Prüfungen ist abgeschlossen, der Agent prüft die Ausgabe](../../assets/guard-preview.png)

*Designvorschau mit Beispieldaten. Die Spaltennamen stimmen überein. Für den Wert mit Komma fehlt noch ein Beleg.*

<details>
<summary>Wie Guard Ergebnisse prüft und mit Unterbrechungen umgeht</summary>

Nach einem Arbeitsschritt des Hauptagenten oder zum Prüfzeitpunkt wertet Guard die sichtbaren Ergebnisse aus. Wenn der Hauptagent frei ist, kann Guard ihn zum nächsten erlaubten Schritt auffordern. Der Hauptagent führt die Arbeit aus.

Jedes Kriterium braucht einen Beleg. Ein Fortschrittsbericht allein reicht nicht aus. Bei vorübergehenden Störungen kann Guard später erneut prüfen. Guard wartet auf erforderliche Freigaben und sendet Anweisungen bei unklarer Zustellung nicht automatisch erneut.

![Simulierte Werkzeugergebnisse, Freigabeanfrage, Fehler und Wiederholungsversuch](../../assets/guard-activity.png)

*Simulierte Ereignisse in `/guard-preview`. Die Vorschau führt die gezeigten Werkzeuge nicht aus.*

</details>

Rex wird nur für ein separates Terminalfenster benötigt. Das Pi-Panel funktioniert ohne Rex. Beim Beenden der Hauptsitzung endet die Überwachung. [Session Guard-Leitfaden (Chinesisch)](../../../pi/GUARDS.md)

## Skill-Katalog

Der aktuelle Quellcode enthält 15 Skills unter [skills/meta](../../../skills/meta/). Jeder Link öffnet die zugehörige `SKILL.md`.

| Kategorie | Skills |
| --- | --- |
| Aufgaben und Themen | [task](../../../skills/meta/task/SKILL.md), [task-execute](../../../skills/meta/task-execute/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md), [task-plan](../../../skills/meta/task-plan/SKILL.md), [task-queue](../../../skills/meta/task-queue/SKILL.md), [task-review](../../../skills/meta/task-review/SKILL.md), [task-topic](../../../skills/meta/task-topic/SKILL.md) |
| Agentenwerkzeuge | [agent-guard](../../../skills/meta/agent-guard/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-migration](../../../skills/meta/agent-migration/SKILL.md), [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md) |
| Hilfsprogramme | [archive](../../../skills/meta/archive/SKILL.md) |

[CSL Skills](https://github.com/SSBun/csl-skills#readme) enthält 14 separat installierbare Skills, darunter `repo-map`, `bug-fix` und `git-conflict`. Der integrierte Commit-Hook wurde entfernt. Du kannst `commit-guard` aus dieser Sammlung weiterhin manuell ausführen. **Privates Repository. Zugriffsberechtigung erforderlich**.

## Häufig verwendete Einstellungen

Verwende die folgenden Befehle in Pi, wenn die Erweiterungen geladen sind.

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

Mit `/csl-settings` stellst du Review-Modell, Denkniveau und Aufgabenbestätigung ein. Standardmäßig gelten Modell und Denkniveau der übergeordneten Sitzung. `solo` speichert die Einstellung im aktuellen Projekt. `inherit` entfernt die Projekteinstellung. Diese Pi-Befehle benötigen die Erweiterungen.

Das Benutzerdatenverzeichnis ist standardmäßig `~/.csl-agent-kit/`. Es lässt sich über `CSL_AGENT_KIT_HOME` ändern. Projektbezogene Daten sind für `.csl-agent-kit/` vorgesehen. Prüfe vor dem Umzug eines älteren Arbeitsbereichs, welche Pfade die installierten Lese- und Schreibkomponenten unterstützen. Führe die Migration dann ausdrücklich mit `agent-migration` aus.

Siehe [Konfigurationsleitfaden](../../../docs/guide.md) und [Speicherspezifikation](../../../docs/storage.md).

## Support und Grenzen

- `archive` speichert ausgewählte Nachrichten der aktuellen Pi-Sitzung. `agent-guard` benötigt die Guard-Erweiterung für Pi.
- Lade den Host nach einem Update gemäß seiner Anleitung neu. In einer laufenden Sitzung können zwischengespeicherte Skills oder Erweiterungen weiterverwendet werden.
- Modelle und externe Dienste können eigene Zugangsdaten oder Kontingente erfordern. Die Installation gewährt keinen Zugriff.
- Die Sprachauswahl gilt für das Projekt-README. Die verfügbaren Sprachen der Oberfläche und der Referenzdokumente können abweichen.
- Das Repository enthält ein [Vorschaubild zum Teilen](../../../docs/assets/social-preview.png) mit [bearbeitbarer SVG-Datei](../../../docs/assets/social-preview.svg). Auf GitHub wird weiterhin das Standardvorschaubild angezeigt.

## Dokumentation

| Ziel | Dokumentation |
| --- | --- |
| Installationsart wählen, Regeln konfigurieren oder Pi-Erweiterungen verwenden | [Konfigurationsleitfaden](../../../docs/guide.md) |
| Datenpfade und Migrationsgrenzen verstehen | [Speicherspezifikation](../../../docs/storage.md) |
| Dauerhafte Themen und gemeinsame Spezifikationen verwalten | [Topic-Spezifikation](../../../skills/meta/task-topic/references/topic-contract.md) |
| Automatisierungs-Hooks erstellen oder verwalten | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [Entwurfsdokument](../../../docs/rfcs/agent-hooks.md) |
| Quellen externer Skills und Änderungen in Upstream-Projekten prüfen | [Verfahren zur Integration externer Skills](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| Änderungen nachlesen | [CHANGELOG](../../../CHANGELOG.md) |

## Entwicklung und Beiträge

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --dry-run --json
```

Diese Befehle prüfen die CLI-Syntax und zeigen die Installationsvorschau. Dabei werden keine Host-Integrationen installiert. Für die lokale Entwicklung kannst du `npm link` und anschließend das Installationsprogramm ausführen. Für Pi kannst du im Stammverzeichnis des Repositorys `pi install .` ausführen.

Der [CI-Workflow](../../../.github/workflows/validate.yml) prüft die CLI unter Node.js 18 und 20 und führt unter Node.js 22.19.0 die vollständige Prüfung aus. `npm run check` enthält die Testsuite. Das Badge verweist auf den aktuellen Status der CI auf GitHub.

Melde Fehler über [Issues](https://github.com/SSBun/csl-agent-kit/issues). Gib Host, Version, Schritte zur Reproduktion und Ausgaben ohne vertrauliche Daten an. Pull Requests sind willkommen. Beachte bei Änderungen an Skill-Paketen [AGENTS.md](../../../AGENTS.md) und führe die zugehörige Qualitätsprüfung aus. Die Markengrafiken liegen als bearbeitbare SVG-Dateien im Repository und enthalten keine Grafiken fremder Marken.

## Lizenz

[MIT](../../../LICENSE) · © 2026 CSL. Quellen und Lizenzbedingungen importierter Skills stehen in der jeweiligen `.repository.json` und in den Lizenzdateien.
