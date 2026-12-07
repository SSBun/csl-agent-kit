<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="Logo de CSL Agent Kit en forme de C, reliant les compétences et les processus de travail">

# CSL Agent Kit

**Ajoutez des compétences, des règles et des processus de travail à votre agent de développement.**

Une boîte à outils personnelle pour Claude Code, Codex, Cursor et Pi. Utilisez les compétences à l’unité ou installez la gestion des tâches, les règles, les procédures opérationnelles (SOP) et les extensions Pi.

[![Version npm](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 ou version ultérieure](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![Licence MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Claude Code](https://img.shields.io/badge/Claude_Code-Integration-D97757?style=flat-square&logo=claude&logoColor=white)](#choisir-un-hôte)
[![Codex](https://img.shields.io/badge/Codex-Integration-412991?style=flat-square)](#choisir-un-hôte)
[![Cursor](https://img.shields.io/badge/Cursor-Integration-181717?style=flat-square)](#choisir-un-hôte)
[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](#choisir-un-hôte)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[Démarrage rapide](#démarrage-rapide) · [Choisir un hôte](#choisir-un-hôte) · [Catalogue des compétences](#catalogue-des-compétences) · [Guide de configuration](../../../docs/guide.md) · [Signaler un problème](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · [简体中文](../zh-CN/README.md) · [繁體中文](../zh-TW/README.md) · [日本語](../ja/README.md) · [한국어](../ko/README.md) · [Deutsch](../de/README.md) · **Français** · [Español](../es/README.md) · [Português (Brasil)](../pt-BR/README.md) · [Русский](../ru/README.md)

</div>

## Exemples d’utilisation

Après l’installation, décrivez le travail à effectuer à un agent qui prend en charge les compétences, ou appelez une compétence par son nom.

```text
Utilise repo-map pour trouver les points d’entrée, les modules principaux et les relations d’appel de ce dépôt.
Utilise bug-fix pour trouver et corriger la cause de cette exception.
Utilise task-plan pour préparer la mise en œuvre de ce changement. Laisse le code du produit intact pour le moment.
```

Ces requêtes sont des exemples. L’hôte et le modèle génèrent les réponses. La sortie de l’aide de la CLI ci-dessous omet les couleurs et l’avis de mise à jour.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]
  csl-agent-kit memory <command> [options]

Run "csl-agent-kit install --help" or "csl-agent-kit memory --help" for details.
```

## Démarrage rapide

La CLI requiert **Node.js 18 ou une version ultérieure**. Installez votre agent séparément. Les extensions Pi nécessitent un environnement Pi compatible. Les extensions prises en charge varient selon l’environnement.

Prévisualisez l’installation.

```bash
npx @ssbun/csl-agent-kit install --all --dry-run
```

Une fois la cible choisie, lancez l’installateur interactif.

```bash
npx @ssbun/csl-agent-kit install
```

L’installateur propose un plugin Cursor local, un plugin Codex et un paquet Pi. Il peut créer ou mettre à jour des intégrations, des liens et des enregistrements, et exécuter des commandes de l’hôte. L’option `--dry-run` affiche seulement le plan. Vos choix sont enregistrés dans le répertoire de données utilisateur et présélectionnés au prochain lancement. Après l’installation, rechargez l’hôte selon ses instructions et essayez une compétence des exemples ci-dessus.

Si vous utilisez régulièrement la CLI, vous pouvez l’installer globalement.

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

Le paquet npm et le code source actuel peuvent avoir des versions différentes. Le badge indique la version publiée sur npm. Les fonctionnalités décrites ici peuvent nécessiter une copie plus récente du code. Consultez le [CHANGELOG](../../../CHANGELOG.md) pour les changements.

## Choisir un hôte

| Hôte | Installation | Utilisation et limites |
| --- | --- | --- |
| Claude Code | Commandes du catalogue de plugins ci-dessous | Les compétences sont accessibles via `/csl:<skill-name>`. Les hooks du cycle de vie sont pris en charge. |
| Codex | `csl-agent-kit install --target codex-plugin` | Installe le plugin à la racine du dépôt, avec les compétences partagées et les hooks du cycle de vie. |
| Cursor | `csl-agent-kit install --target cursor` | Après l’installation, exécutez `Developer: Reload Window`. Cette intégration ne prend pas en charge l’injection de contexte dans les requêtes. |
| Pi | `csl-agent-kit install --target pi` | La commande native est `/skill:<skill-name>`. Les extensions ajoutent des alias de commandes, une passerelle de contexte et un panneau de configuration. |

Installez le plugin Claude Code depuis le catalogue de plugins de cet hôte.

```text
/plugin marketplace add SSBun/csl-agent-kit
/plugin install csl@SSBun-csl-agent-kit
```

Pour installer uniquement les compétences, utilisez la [CLI Agent Skills](https://skills.sh/) autonome.

```bash
npx skills add SSBun/csl-agent-kit --list
npx skills add SSBun/csl-agent-kit --skill repo-map -a codex -g -y
```

Remplacez `-a codex` par l’option de votre hôte, par exemple `-a cursor`. Cette méthode installe uniquement les compétences. Pour les hooks et les extensions Pi, installez le plugin complet séparément. Conservez une seule copie de chaque compétence pour éviter de charger la mauvaise version. Le [guide de configuration](../../../docs/guide.md#安装选项) détaille les autres options.

## Cas d’usage

| Situation | Fonctionnalités | Résultat |
| --- | --- | --- |
| Découvrir un dépôt ou diagnostiquer une panne | `repo-map`, `bug-fix`, `git-conflict` | Partez des points d’entrée, des appels et des traces d’erreur pour comprendre le code ou corriger le problème. |
| Interrompre le travail et le reprendre plus tard | `task`, `task-plan`, `task-queue` | Conservez les objectifs, l’avancement, les preuves et les notes de reprise dans les dossiers de tâches. |
| Appliquer des exigences communes à plusieurs tâches | `topic`, `agent-rules`, `agent-sops` | Maintenez des spécifications durables, des règles persistantes et des procédures adaptées à chaque situation. |
| Réutiliser les connaissances entre les tâches | `agent-memory` | Lisez les connaissances actuelles dans les fichiers Markdown utilisateur et projet. Pi peut les maintenir en arrière-plan. |
| Vérifier et livrer des compétences | `task-review`, `skill-quality`, `commit-guard` | Examinez les résultats, effectuez des contrôles déterministes sur les paquets et empêchez les notes de revue temporaires d’entrer dans les commits. |

Le processus prend en charge la planification, la réalisation d’un résultat et la coordination de plusieurs résultats. Le mode de confirmation par défaut affiche l’objectif avant une mise en œuvre substantielle. SOLO réduit les confirmations répétées dans le périmètre autorisé par l’utilisateur. La revue dépend du risque. Les travaux complexes ou à risque élevé exigent une revue indépendante et un hôte capable de lancer des sous-agents.

## Catalogue des compétences

Les compétences partagées suivent le standard ouvert [Agent Skills](https://agentskills.io). L’hôte découvre les compétences actives dans les fichiers `SKILL.md` des répertoires terminaux sous [skills](../../../skills/). La commande d’appel dépend de l’hôte.

| Catégorie | Compétences |
| --- | --- |
| Compréhension et explications | [repo-map](../../../skills/dev/repo-map/SKILL.md), [project-index](../../../skills/dev/project-index/SKILL.md), [tldr](../../../skills/dev/tldr/SKILL.md), [align](../../../skills/dev/align/SKILL.md), [eli5](../../../skills/dev/eli5/SKILL.md) |
| Développement et collaboration | [brainstorming](../../../skills/dev/brainstorming/SKILL.md), [bug-fix](../../../skills/dev/bug-fix/SKILL.md), [git-conflict](../../../skills/dev/git-conflict/SKILL.md), [code-inline-review](../../../skills/dev/code-inline-review/SKILL.md), [commit-guard](../../../skills/dev/commit-guard/SKILL.md) |
| Tâches et thèmes | [task](../../../skills/meta/task/SKILL.md), [task-plan](../../../skills/meta/task-plan/SKILL.md), [task-queue](../../../skills/meta/task-queue/SKILL.md), [task-review](../../../skills/meta/task-review/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md), [topic](../../../skills/meta/topic/SKILL.md) |
| Règles et données | [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-migration](../../../skills/meta/agent-migration/SKILL.md), [archive](../../../skills/meta/archive/SKILL.md), [skill-quality](../../../skills/meta/skill-quality/SKILL.md) |
| Graphisme et design | [beautiful-mermaid](../../../skills/dev/beautiful-mermaid/SKILL.md), [create-app-icon](../../../skills/domain/create-app-icon/SKILL.md), [figma-describe](../../../skills/domain/figma-describe/SKILL.md) |
| Processus internes | [venom-cli](../../../skills/domain/venom-cli/SKILL.md), [yunxiao](../../../skills/domain/yunxiao/SKILL.md) — Ces compétences nécessitent les outils, les comptes et les autorisations de Zhihu. |

`code-inline-review` ajoute des notes de revue temporaires au code source uniquement sur demande. `archive` conserve une plage sélectionnée de messages visibles dans la session Pi en cours. `deliberate`, `adversarial-review`, `analyze-project`, `release` et `zhihu` figurent dans les [archives](../../../deprecated/README.md). Les versions archivées de `deliberate` et `adversarial-review` restent à intégrer à `main`. La compétence habituelle `task-review` reste disponible.

La compétence distincte `task-execute` et le nom `task-topic` nécessitent une copie qui inclut la mise à jour du processus de gestion des tâches. Le catalogue pointe vers les entrées actuelles sur `main`.

## Réglages courants

Une fois les extensions chargées dans Pi, utilisez les commandes suivantes.

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings` règle le modèle de revue, son niveau de raisonnement et la préférence de confirmation des tâches. Le modèle de revue et le niveau de raisonnement héritent par défaut des réglages de la session parente. `solo` enregistre la préférence du projet courant. `inherit` supprime le réglage propre au projet. Ces commandes Pi nécessitent les extensions.

Pour utiliser Session Guard, chargez l’extension Guard de CSL Agent Kit dans Pi. `/guard create` lance un Guard avec son propre démon, sa session et son minuteur. `/guard` ouvre le sélecteur. Les Guards partagent un panneau avec les tâches et les thèmes. La première version affiche le terminal dans Rex. Consultez le [guide Session Guard](../../../pi/GUARDS.md) pour l’usage, le cycle de vie et les limites de prise en charge.

Le répertoire de données utilisateur est `~/.csl-agent-kit/` par défaut. Vous pouvez le définir avec `CSL_AGENT_KIT_HOME`. Les données de projet sont destinées à `.csl-agent-kit/`. Avant de déplacer les données d’un ancien espace de travail, vérifiez la prise en charge par les composants de lecture et d’écriture installés, puis lancez une migration explicite avec `agent-migration`. Les anciens formats Memory restent en lecture seule et nécessitent une mise à niveau explicite. Memory n’importe pas automatiquement les anciens Context/Lessons et ne crée pas de sauvegardes historiques.

Consultez le [guide de configuration](../../../docs/guide.md), la [spécification de stockage](../../../docs/storage.md) et la [documentation Memory](../../../docs/memory.md).

## Prise en charge et limites

- Cette boîte à outils personnelle propose des compétences génériques et des processus internes. Choisissez les compétences adaptées à votre travail.
- L’injection de contexte, les commandes et les outils varient selon l’hôte. Pi prend en charge la maintenance de la mémoire de session en arrière-plan.
- Après une mise à jour, rechargez l’hôte selon ses instructions. Une session déjà ouverte peut continuer à utiliser des compétences ou extensions en cache.
- Les modèles, la génération d’images, les plateformes de design et les processus internes peuvent nécessiter des identifiants, des services ou des quotas distincts. L’installation ne confère pas ces accès.
- Le sélecteur de langue s’applique au README du projet. Les langues disponibles pour l’interface et les documents de référence peuvent varier.
- Le dépôt contient une [image de partage](../../../docs/assets/social-preview.png) et son [SVG modifiable](../../../docs/assets/social-preview.svg). Le dépôt GitHub utilise encore son aperçu de partage par défaut.

## Documentation

| Objectif | Document |
| --- | --- |
| Choisir le mode d’installation, configurer des règles ou utiliser les extensions Pi | [Guide de configuration](../../../docs/guide.md) |
| Comprendre l’emplacement des données et les limites de migration | [Spécification de stockage](../../../docs/storage.md) |
| Rechercher des connaissances, régler la maintenance ou mettre à niveau une ancienne bibliothèque Memory | [Memory](../../../docs/memory.md) |
| Gérer des thèmes durables et des spécifications partagées | [Contrat Topic](../../../skills/meta/topic/references/topic-contract.md) |
| Créer ou gérer les hooks d’automatisation | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [Notes de conception](../../../docs/rfcs/agent-hooks.md) |
| Vérifier les sources des compétences tierces et les changements en amont | [Procédure d’intégration des compétences tierces](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| Voir les changements | [CHANGELOG](../../../CHANGELOG.md) |

## Développement et contributions

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --all --dry-run --json
```

Ces commandes vérifient la syntaxe de la CLI et prévisualisent l’installation. Elles n’installent aucune intégration. Pour le développement local, exécutez `npm link`, puis l’installateur. Pour Pi, vous pouvez exécuter `pi install .` à la racine du dépôt.

Le [workflow CI](../../../.github/workflows/validate.yml) vérifie la CLI sur Node.js 18 et 20 et lance la vérification complète sur Node.js 22.19.0. `npm run check` inclut la suite de tests. Le badge donne accès à l’état actuel de la CI distante.

Signalez les problèmes dans [Issues](https://github.com/SSBun/csl-agent-kit/issues). Indiquez l’hôte, la version, les étapes de reproduction et les sorties expurgées des données sensibles. Les pull requests sont bienvenues. Pour toute modification d’un paquet de compétences, suivez [AGENTS.md](../../../AGENTS.md) et lancez son contrôle qualité. Les éléments graphiques de la marque sont des SVG modifiables du dépôt et ne reprennent pas de visuels de marques tierces.

## Licence

[MIT](../../../LICENSE) · © 2026 CSL. Les sources et les conditions de licence des compétences importées figurent dans leurs fichiers `.repository.json` et leurs fichiers de licence.
