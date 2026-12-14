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
Utilise task-plan pour préparer la mise en œuvre de ce changement. Laisse le code du produit intact pour le moment.
Utilise task-review pour examiner mes modifications et signaler les problèmes sans modifier les fichiers.
Utilise agent-rules pour afficher les règles applicables à ce projet.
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

**Version** · Après la séparation, le paquet principal contiendra 16 compétences. La branche actuelle inclut encore les compétences de développement et spécialisées et utilise `task` et `topic`.

Les compétences de base fonctionnent sans CSL Skills. Pour ajouter des compétences de développement ou spécialisées, suivez les instructions de ce dépôt. Son programme d’installation nécessite Node.js 22.18 ou version ultérieure et, pour Pi, la CLI de Pi. [Guide d’installation (en chinois)](../../guide.md#源码检出与技能安装)

## Cas d’usage

| Situation | Fonctionnalités | Résultat |
| --- | --- | --- |
| Planifier une modification | `task-plan`, `task-grill` | Définissez le résultat attendu et réglez les questions en suspens avant de modifier le code. |
| Exécuter des tâches | `task`, `task-queue` | Traitez une tâche ou plusieurs dans l’ordre et enregistrez votre progression pour reprendre plus tard. |
| Appliquer des exigences communes à plusieurs tâches | `topic`, `agent-rules`, `agent-sops` | Maintenez des spécifications durables, des règles persistantes et des procédures adaptées à chaque situation. |
| Examiner des modifications | `task-review`, `skill-quality` | Obtenez un rapport sans modifier les fichiers. Vérifiez séparément les paquets de compétences avec `skill-quality`. |

Le processus prend en charge la planification, la réalisation d’un résultat et la coordination de plusieurs résultats. Le mode de confirmation par défaut affiche l’objectif avant une mise en œuvre substantielle. SOLO réduit les confirmations répétées dans le périmètre autorisé par l’utilisateur. La revue dépend du risque. Les travaux complexes ou à risque élevé exigent une revue indépendante et un hôte capable de lancer des sous-agents.

## Session Guard · Superviser un export CSV dans Pi

> **Version** · Cette section présente la prochaine version. Pour la version actuelle, consultez [Guide Session Guard (en chinois)](../../../pi/GUARDS.md) · `/guard create` · `/guard chat`

Chargez l’extension Guard de CSL Agent Kit dans Pi et ouvrez le panneau avec `/guard`. Pour le premier Guard, appuyez sur Entrée pour accepter le nom `supervisor`, puis décrivez votre objectif dans la conversation.

> Supervise l’export CSV. Vérifie que les noms des colonnes correspondent à la liste convenue et qu’une valeur contenant une virgule reste dans une seule colonne. Demande mon accord avant de publier.

Confirmez les critères et lancez `/start` dans le panneau. Avec `/check`, consultez le dernier résultat sans envoyer de consigne. Si une autorisation est requise, revenez à la session principale pour décider.

![Un contrôle CSV sur deux est validé et l’agent vérifie le fichier produit](../../assets/guard-preview.png)

*Aperçu de l’interface avec des données simulées. Les noms des colonnes correspondent. Il reste à vérifier la valeur contenant une virgule sur un exemple.*

<details>
<summary>Comment Guard vérifie les résultats et gère les interruptions</summary>

À la fin du tour de l’agent principal ou à l’heure prévue, Guard examine les résultats visibles. Si l’agent principal est disponible, Guard peut lui demander de passer à l’étape autorisée suivante. L’agent principal effectue le travail.

Chaque critère exige une preuve. Un rapport d’avancement seul ne suffit pas. Guard peut réessayer après une panne temporaire. Il attend les autorisations requises et ne renvoie pas automatiquement une consigne si sa réception est incertaine.

![Simulation des résultats des outils, d’une demande d’autorisation, d’erreurs et d’une nouvelle tentative](../../assets/guard-activity.png)

*Événements simulés dans `/guard-preview`. L’aperçu n’exécute aucun des outils affichés.*

</details>

Le panneau Pi fonctionne sans Rex. Seule une fenêtre de terminal distincte nécessite Rex. La supervision s’arrête à la fermeture de la session principale. [Guide Session Guard (en chinois)](../../../pi/GUARDS.md)

## Catalogue des compétences

Après la séparation, le paquet principal contiendra 16 compétences. La branche actuelle inclut encore les compétences de développement et spécialisées et utilise `task` et `topic`. [Compétences actuelles](../../../skills/)

| Catégorie | Compétences |
| --- | --- |
| Tâches et sujets | [task](../../../skills/meta/task/SKILL.md), `task-execute`, [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md), [task-plan](../../../skills/meta/task-plan/SKILL.md), [task-queue](../../../skills/meta/task-queue/SKILL.md), [task-review](../../../skills/meta/task-review/SKILL.md), `task-topic` |
| Outils de l’agent | [agent-guard](../../../skills/meta/agent-guard/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-migration](../../../skills/meta/agent-migration/SKILL.md), [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md) |
| Utilitaires | [archive](../../../skills/meta/archive/SKILL.md), [skill-quality](../../../skills/meta/skill-quality/SKILL.md) |

**Version** · Cette section présente la prochaine version. Pour la version actuelle, consultez [Compétences actuelles](../../../skills/)

[CSL Skills](https://github.com/SSBun/csl-skills#readme) propose 14 compétences à installer séparément, dont `repo-map`, `bug-fix` et `git-conflict`. Le hook de commit intégré a été supprimé. Vous pouvez toujours lancer `commit-guard` manuellement depuis cette collection. **Dépôt privé accessible sur autorisation**.

## Réglages courants

Une fois les extensions chargées dans Pi, utilisez les commandes suivantes.

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings` règle le modèle de revue, son niveau de raisonnement et la préférence de confirmation des tâches. Le modèle de revue et le niveau de raisonnement héritent par défaut des réglages de la session parente. `solo` enregistre la préférence du projet courant. `inherit` supprime le réglage propre au projet. Ces commandes Pi nécessitent les extensions.

Le répertoire de données utilisateur est `~/.csl-agent-kit/` par défaut. Vous pouvez le définir avec `CSL_AGENT_KIT_HOME`. Les données de projet sont destinées à `.csl-agent-kit/`. Avant de déplacer les données d’un ancien espace de travail, vérifiez la prise en charge par les composants de lecture et d’écriture installés, puis lancez une migration explicite avec `agent-migration`. Les anciens formats Memory restent en lecture seule et nécessitent une mise à niveau explicite. Memory n’importe pas automatiquement les anciens Context/Lessons et ne crée pas de sauvegardes historiques.

Consultez le [guide de configuration](../../../docs/guide.md), la [spécification de stockage](../../../docs/storage.md) et la [documentation Memory](../../../docs/memory.md).

## Prise en charge et limites

- `archive` enregistre les messages sélectionnés de la session Pi en cours. `agent-guard` nécessite l’extension Guard de Pi.
- L’injection de contexte, les commandes et les outils varient selon l’hôte. Pi prend en charge la maintenance de la mémoire de session en arrière-plan.
- Après une mise à jour, rechargez l’hôte selon ses instructions. Une session déjà ouverte peut continuer à utiliser des compétences ou extensions en cache.
- Les modèles et services externes peuvent nécessiter des identifiants ou des quotas distincts. L’installation ne donne aucun droit d’accès.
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
