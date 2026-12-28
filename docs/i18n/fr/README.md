<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="Logo de CSL Agent Kit en forme de C, reliant les compétences et les processus de travail">

# CSL Agent Kit

*Même si je n’écris plus moi-même chaque ligne de code, j’ai toujours besoin de comprendre ce qui se passe dans mon projet.*

**Suivez vos tâches d’une session Pi à l’autre.**

Exclusivement pour Pi. Gérez les tâches, les sous-agents, les revues, la mémoire, les règles et les sessions.

[![Version npm](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 ou version ultérieure](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![Licence MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](https://pi.dev/)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[Démarrage rapide](#démarrage-rapide) · [Catalogue des compétences](#catalogue-des-compétences) · [Guide de configuration](../../../docs/guide.md) · [Signaler un problème](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · [简体中文](../zh-CN/README.md) · [繁體中文](../zh-TW/README.md) · [日本語](../ja/README.md) · [한국어](../ko/README.md) · [Deutsch](../de/README.md) · **Français** · [Español](../es/README.md) · [Português (Brasil)](../pt-BR/README.md) · [Русский](../ru/README.md)

</div>

## Trois tâches. Laquelle attend votre décision ?

Hier, vous avez décidé de conserver la sortie JSON. Aujourd’hui, `/tasks` affiche deux tâches bloquées dans une nouvelle session Pi. Une seule attend votre décision.

| Exemple | État | Étape suivante |
| --- | --- | --- |
| `api-fields` | Bloquée | Choisissez l’ordre des colonnes CSV, `id,name` ou `name,id`. |
| `csv-export` | Bloquée | Attendez la confirmation de l’ordre et relisez la décision sur JSON. |
| `fix-label` | En cours | Poursuivez la correction de la coquille indépendamment. |

[Créer les exemples sans appel au modèle (chinois)](../../three-tasks.md) · [Installer les sources (anglais)](../../release-candidate.md)

<details>
<summary>Exemples de demandes et aide de la CLI</summary>


```text
Utilise task pour préparer la mise en œuvre de ce changement. Laisse le code du produit intact pour le moment.
Utilise task pour examiner mes modifications et signaler les problèmes sans modifier les fichiers.
Utilise agent-rules pour afficher les règles applicables à ce projet.
```

Ces requêtes sont des exemples. L’hôte et le modèle génèrent les réponses. La sortie de l’aide de la CLI ci-dessous omet les couleurs et l’avis de mise à jour.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]

Run "csl-agent-kit install --help" for details.
```

</details>

## Démarrage rapide

Ce guide décrit le code source. Vérifiez `npm view @ssbun/csl-agent-kit version`. Le paquet npm 5.0.0 ne contient pas les extensions Guard, Memory, Settings et Subagent. [Guide en anglais](../../release-candidate.md)

Memory est activée par défaut. Sur les systèmes macOS et Linux compatibles, un modèle d’environ 639 Mo peut être téléchargé à l’installation ou lors de la première session du projet. Les données locales sont en clair. Les échanges visibles et les éléments de preuve du projet peuvent être transmis au fournisseur de modèles configuré. À l’installation et au lancement de Pi, utilisez `CSL_MEMORY_ENABLED=0` pour désactiver Memory ou `CSL_MEMORY_EMBEDDING=0` pour désactiver uniquement les plongements vectoriels. Les appels supplémentaires peuvent être facturés.

Demandez à Pi de planifier uniquement l’export CSV et de consigner la décision de conserver JSON. Ouvrez `/tasks` dans une autre session du même projet pour retrouver l’avancement et la décision.

Installez Pi au préalable. La CLI nécessite Node.js 18 ou plus.

### Démonstration à partir des sources

Suivez le [guide en deux sessions (anglais)](../../release-candidate.md) pour installer la copie locale avec Memory désactivée.

### Paquet publié sur npm

Prévisualisez l’installation. Même avec `--dry-run`, `npx` peut télécharger le paquet et exécuter des scripts d’installation.

```bash
npx @ssbun/csl-agent-kit install --dry-run
```

Installez le paquet directement dans Pi.

```bash
pi install npm:@ssbun/csl-agent-kit
```

Dans Pi, exécutez `/reload`, puis essayez `/skill:task`.

Si vous utilisez régulièrement la CLI, vous pouvez l’installer globalement.

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

Le paquet npm et le code source actuel peuvent avoir des versions différentes. Le badge indique la version publiée sur npm. Les fonctionnalités décrites ici peuvent nécessiter une copie plus récente du code. Consultez le [CHANGELOG](../../../CHANGELOG.md) pour les changements.

Les compétences de base fonctionnent sans CSL Skills. Pour ajouter des compétences de développement ou spécialisées, suivez les instructions de ce dépôt. Son programme d’installation nécessite Node.js 22.18 ou version ultérieure et, pour Pi, la CLI de Pi. [Guide d’installation (en chinois)](../../guide.md#源码检出与技能安装)

## Cas d’usage

| Situation | Fonctionnalités | Résultat |
| --- | --- | --- |
| Planifier une modification | `task`, `task-grill` | Définissez le résultat attendu et réglez les questions en suspens avant de modifier le code. |
| Exécuter des tâches | `task` | Traitez une tâche ou plusieurs dans l’ordre et enregistrez votre progression pour reprendre plus tard. |
| Appliquer des exigences communes à plusieurs tâches | `task`, `agent-rules`, `agent-sops` | Maintenez des spécifications durables, des règles persistantes et des procédures adaptées à chaque situation. |
| Examiner des modifications | `task` | Obtenez un rapport sans modifier les fichiers. |

Le processus prend en charge la planification, la réalisation d’un résultat et la coordination de plusieurs résultats. Le mode de confirmation par défaut affiche l’objectif avant une mise en œuvre substantielle. SOLO réduit les confirmations répétées dans le périmètre autorisé par l’utilisateur. La revue dépend du risque. Les tâches complexes ou à haut risque exigent une revue indépendante. Si elle ne peut aboutir, il faut réessayer ou laisser la tâche bloquée.

## Session Guard

`/guard` · Mission · Activity · Instructions · History · [Guide Session Guard (en chinois)](../../../pi/GUARDS.md)

## Catalogue des compétences

[Pi](../../../package.json) · [skills/meta](../../../skills/meta/) · 9 `SKILL.md`

| Catégorie | Compétences |
| --- | --- |
| Tâches et sujets | [task](../../../skills/meta/task/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md) |
| Outils de l’agent | [agent-guard](../../../skills/meta/agent-guard/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md) |
| Utilitaires | [archive](../../../skills/meta/archive/SKILL.md) |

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

Le répertoire de données utilisateur est `~/.csl-agent-kit/` par défaut. Vous pouvez le définir avec `CSL_AGENT_KIT_HOME`. Les données de projet sont destinées à `.csl-agent-kit/`. Avant de déplacer les données d’un ancien espace de travail, vérifiez la prise en charge par les composants de lecture et d’écriture installés, puis lancez une migration explicite avec [docs/storage.md](../../../docs/storage.md).

Consultez le [guide de configuration](../../../docs/guide.md) et la [spécification de stockage](../../../docs/storage.md).

## Prise en charge et limites

- `archive` enregistre les messages sélectionnés de la session Pi en cours. `agent-guard` nécessite l’extension Guard de Pi.
- Après une mise à jour, rechargez l’hôte selon ses instructions. Une session déjà ouverte peut continuer à utiliser des compétences ou extensions en cache.
- Les modèles et services externes peuvent nécessiter des identifiants ou des quotas distincts. L’installation ne donne aucun droit d’accès.
- Le sélecteur de langue s’applique au README du projet. Les langues disponibles pour l’interface et les documents de référence peuvent varier.
- [Aperçu GitHub](../../assets/github-preview.png) · [SVG modifiable](../../assets/github-preview.svg) · [Dossier de presse](../../press-kit.md)

## Documentation

| Objectif | Document |
| --- | --- |
| Choisir le mode d’installation, configurer des règles ou utiliser les extensions Pi | [Guide de configuration](../../../docs/guide.md) |
| Comprendre l’emplacement des données et les limites de migration | [Spécification de stockage](../../../docs/storage.md) |
| Gérer des thèmes durables et des spécifications partagées | [Contrat Topic](../../../skills/meta/task/references/operations.md) |
| Créer ou gérer les hooks d’automatisation | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [Notes de conception](../../../docs/rfcs/agent-hooks.md) |
| Vérifier les sources des compétences tierces et les changements en amont | [Procédure d’intégration des compétences tierces](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| Voir les changements | [CHANGELOG](../../../CHANGELOG.md) |

## Développement et contributions

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --dry-run --json
```

Ces commandes vérifient la syntaxe de la CLI et prévisualisent l’installation. Elles n’installent aucune intégration. Pour le développement local, exécutez `npm link`, puis l’installateur. Pour Pi, vous pouvez exécuter `pi install .` à la racine du dépôt.

Le [workflow CI](../../../.github/workflows/validate.yml) vérifie la CLI sur Node.js 18 et 20 et lance la vérification complète sur Node.js 22.19.0. `npm run check` inclut la suite de tests. Le badge donne accès à l’état actuel de la CI distante.

Signalez les problèmes dans [Issues](https://github.com/SSBun/csl-agent-kit/issues). Indiquez l’hôte, la version, les étapes de reproduction et les sorties expurgées des données sensibles. Les pull requests sont bienvenues. Pour toute modification d’un paquet de compétences, suivez [AGENTS.md](../../../AGENTS.md) et lancez son contrôle qualité. Les éléments graphiques de la marque sont des SVG modifiables du dépôt et ne reprennent pas de visuels de marques tierces.

## Licence

[MIT](../../../LICENSE) · © 2026 CSL. Les sources et les conditions de licence des compétences importées figurent dans leurs fichiers `.repository.json` et leurs fichiers de licence.
