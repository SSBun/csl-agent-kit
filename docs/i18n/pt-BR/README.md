<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="Logotipo em forma de C do CSL Agent Kit, conectando habilidades e fluxos de trabalho">

# CSL Agent Kit

**Adicione habilidades, regras e fluxos de tarefas ao seu agente de programação.**

Um kit pessoal de ferramentas para Claude Code, Codex, Cursor e Pi. Use habilidades separadamente ou instale o gerenciamento de tarefas, as regras, os procedimentos operacionais padrão (SOPs) e as extensões do Pi.

[![Versão no npm](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 ou posterior](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![Licença MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Claude Code](https://img.shields.io/badge/Claude_Code-Integration-D97757?style=flat-square&logo=claude&logoColor=white)](#escolha-um-ambiente)
[![Codex](https://img.shields.io/badge/Codex-Integration-412991?style=flat-square)](#escolha-um-ambiente)
[![Cursor](https://img.shields.io/badge/Cursor-Integration-181717?style=flat-square)](#escolha-um-ambiente)
[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](#escolha-um-ambiente)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[Início rápido](#início-rápido) · [Escolha um ambiente](#escolha-um-ambiente) · [Catálogo de habilidades](#catálogo-de-habilidades) · [Guia de configuração](../../../docs/guide.md) · [Relatar um problema](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · [简体中文](../zh-CN/README.md) · [繁體中文](../zh-TW/README.md) · [日本語](../ja/README.md) · [한국어](../ko/README.md) · [Deutsch](../de/README.md) · [Français](../fr/README.md) · [Español](../es/README.md) · **Português (Brasil)** · [Русский](../ru/README.md)

</div>

## Exemplos de uso

Depois de instalar, descreva o que você quer fazer em um agente com suporte a habilidades ou chame uma habilidade pelo nome.

```text
Use repo-map para encontrar os pontos de entrada, módulos principais e relações de chamada deste repositório.
Use bug-fix para encontrar e corrigir a causa desta exceção.
Use task-plan para planejar esta mudança. Deixe o código do produto intacto por enquanto.
```

Essas solicitações são exemplos. O ambiente e o modelo geram as respostas. A saída de ajuda da CLI abaixo omite as cores e o aviso de atualização.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]
  csl-agent-kit memory <command> [options]

Run "csl-agent-kit install --help" or "csl-agent-kit memory --help" for details.
```

## Início rápido

A CLI exige **Node.js 18 ou posterior**. Instale o agente separadamente. As extensões do Pi exigem um ambiente Pi compatível. O suporte a cada extensão depende do ambiente de execução.

Confira a prévia da instalação.

```bash
npx @ssbun/csl-agent-kit install --all --dry-run
```

Depois de escolher o destino, execute o instalador interativo.

```bash
npx @ssbun/csl-agent-kit install
```

O instalador oferece um plugin local do Cursor, um plugin do Codex e um pacote do Pi. Ele pode criar ou atualizar integrações, links e registros, bem como executar comandos do ambiente. `--dry-run` só exibe o plano. A seleção é salva no diretório de dados do usuário e fica pré-selecionada na próxima execução. Depois de instalar, recarregue o ambiente conforme as instruções dele e experimente uma das habilidades acima.

Se você usa a CLI com frequência, pode instalá-la globalmente.

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

O pacote do npm e o código-fonte atual podem estar em versões diferentes. O selo exibe a versão publicada no npm. Os recursos descritos aqui podem exigir uma cópia mais recente do código. Veja as mudanças no [CHANGELOG](../../../CHANGELOG.md).

## Escolha um ambiente

| Ambiente | Instalação | Uso e limites |
| --- | --- | --- |
| Claude Code | Comandos do catálogo de plugins abaixo | Chama habilidades com `/csl:<skill-name>` e aceita hooks do ciclo de vida. |
| Codex | `csl-agent-kit install --target codex-plugin` | Instala o plugin da raiz do repositório com habilidades compartilhadas e hooks do ciclo de vida. |
| Cursor | `csl-agent-kit install --target cursor` | Execute `Developer: Reload Window` depois de instalar. A integração não oferece injeção de contexto no prompt. |
| Pi | `csl-agent-kit install --target pi` | O comando nativo é `/skill:<skill-name>`. As extensões adicionam aliases de comandos, uma ponte de contexto e um painel de configuração. |

Instale o plugin do Claude Code pelo catálogo de plugins do próprio ambiente.

```text
/plugin marketplace add SSBun/csl-agent-kit
/plugin install csl@SSBun-csl-agent-kit
```

Para instalar só as habilidades, use a [CLI do Agent Skills](https://skills.sh/) independente.

```bash
npx skills add SSBun/csl-agent-kit --list
npx skills add SSBun/csl-agent-kit --skill repo-map -a codex -g -y
```

Troque `-a codex` pela opção do seu ambiente, como `-a cursor`. Esse método só instala as habilidades. Instale o plugin completo separadamente para usar hooks e extensões do Pi. Mantenha uma cópia de cada habilidade para evitar carregar a versão errada. Consulte o [guia de configuração](../../../docs/guide.md#安装选项) para outras opções de instalação.

## O que você pode fazer

| Situação | Recursos | Resultado |
| --- | --- | --- |
| Explorar um repositório desconhecido ou diagnosticar uma falha | `repo-map`, `bug-fix`, `git-conflict` | Use pontos de entrada, chamadas e informações de erro para entender o código ou resolver o problema. |
| Interromper o trabalho e retomá-lo depois | `task`, `task-plan`, `task-queue` | Guarde objetivos, progresso, evidências e notas de retomada nos registros das tarefas. |
| Aplicar requisitos comuns a várias tarefas | `topic`, `agent-rules`, `agent-sops` | Mantenha especificações duradouras, regras persistentes e procedimentos para situações específicas. |
| Reutilizar conhecimento entre tarefas | `agent-memory` | Consulte o conhecimento atualizado nos arquivos Markdown do usuário e do projeto. O Pi pode mantê-lo em segundo plano. |
| Verificar e entregar habilidades | `task-review`, `skill-quality`, `commit-guard` | Revise resultados, execute verificações determinísticas nos pacotes de habilidades e impeça que anotações temporárias de revisão entrem nos commits. |

O fluxo de tarefas permite preparar um plano, executar um resultado ou coordenar vários resultados. O modo de confirmação padrão mostra o objetivo antes de uma implementação substancial. SOLO reduz confirmações repetidas dentro do escopo autorizado pelo usuário. A revisão depende do risco. Trabalhos complexos ou de alto risco exigem uma revisão independente e um ambiente com suporte a subagentes.

## Catálogo de habilidades

As habilidades compartilhadas seguem o padrão aberto [Agent Skills](https://agentskills.io). O ambiente encontra as habilidades ativas nos arquivos `SKILL.md` dos diretórios finais em [skills](../../../skills/). A forma de chamar cada habilidade depende do ambiente.

| Categoria | Habilidades |
| --- | --- |
| Compreensão e explicação | [repo-map](../../../skills/dev/repo-map/SKILL.md), [project-index](../../../skills/dev/project-index/SKILL.md), [tldr](../../../skills/dev/tldr/SKILL.md), [align](../../../skills/dev/align/SKILL.md), [eli5](../../../skills/dev/eli5/SKILL.md) |
| Desenvolvimento e colaboração | [brainstorming](../../../skills/dev/brainstorming/SKILL.md), [bug-fix](../../../skills/dev/bug-fix/SKILL.md), [git-conflict](../../../skills/dev/git-conflict/SKILL.md), [code-inline-review](../../../skills/dev/code-inline-review/SKILL.md), [commit-guard](../../../skills/dev/commit-guard/SKILL.md) |
| Tarefas e tópicos | [task](../../../skills/meta/task/SKILL.md), [task-plan](../../../skills/meta/task-plan/SKILL.md), [task-queue](../../../skills/meta/task-queue/SKILL.md), [task-review](../../../skills/meta/task-review/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md), [topic](../../../skills/meta/topic/SKILL.md) |
| Regras e dados | [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-migration](../../../skills/meta/agent-migration/SKILL.md), [archive](../../../skills/meta/archive/SKILL.md), [skill-quality](../../../skills/meta/skill-quality/SKILL.md) |
| Gráficos e design | [beautiful-mermaid](../../../skills/dev/beautiful-mermaid/SKILL.md), [create-app-icon](../../../skills/domain/create-app-icon/SKILL.md), [figma-describe](../../../skills/domain/figma-describe/SKILL.md) |
| Fluxos internos | [venom-cli](../../../skills/domain/venom-cli/SKILL.md), [yunxiao](../../../skills/domain/yunxiao/SKILL.md) — Essas habilidades exigem ferramentas, contas e permissões do Zhihu. |

`code-inline-review` adiciona anotações temporárias de revisão ao código-fonte quando solicitado. `archive` guarda um intervalo selecionado de mensagens visíveis da sessão atual do Pi. `deliberate`, `adversarial-review`, `analyze-project`, `release` e `zhihu` estão listados no [arquivo](../../../deprecated/README.md). As implementações arquivadas de `deliberate` e `adversarial-review` ainda não fazem parte de `main`. A habilidade padrão `task-review` continua disponível.

A habilidade separada `task-execute` e o nome `task-topic` exigem uma cópia que inclua a atualização do fluxo de tarefas. O catálogo aponta para as entradas atuais em `main`.

## Configurações comuns

Use estes comandos no Pi com as extensões carregadas.

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings` define o modelo de revisão, o nível de raciocínio e a preferência de confirmação de tarefas. Por padrão, o modelo e o nível de raciocínio vêm da sessão pai. `solo` salva a preferência do projeto atual. `inherit` remove a preferência específica do projeto. Esses comandos do Pi dependem das extensões.

Para usar o Session Guard, carregue a extensão Guard do CSL Agent Kit no Pi. `/guard create` inicia um Guard com seu próprio daemon, sessão e temporizador. `/guard` abre o seletor. Os Guards compartilham um painel com as tarefas e os tópicos. A primeira versão usa o Rex para visualizar o terminal. Consulte o [guia do Session Guard](../../../pi/GUARDS.md) para conhecer o uso, o ciclo de vida e os limites de suporte.

O diretório padrão dos dados do usuário é `~/.csl-agent-kit/`. Use `CSL_AGENT_KIT_HOME` para alterá-lo. O layout previsto para os dados do projeto usa `.csl-agent-kit/`. Antes de mover dados de um espaço de trabalho antigo, verifique o que os componentes de leitura e gravação instalados aceitam e execute a migração explicitamente com `agent-migration`. Formatos antigos do Memory ficam em modo somente leitura e exigem uma atualização explícita. O Memory não importa automaticamente Context/Lessons antigos nem cria backups históricos.

Consulte o [guia de configuração](../../../docs/guide.md), a [especificação de armazenamento](../../../docs/storage.md) e a [documentação do Memory](../../../docs/memory.md).

## Suporte e limites

- Este kit pessoal inclui habilidades de uso geral e fluxos internos. Escolha as que se aplicam ao seu trabalho.
- A injeção de contexto, os comandos e as ferramentas variam conforme o ambiente. O Pi aceita manutenção em segundo plano da memória da sessão.
- Após atualizar, recarregue o ambiente conforme as instruções dele. Uma sessão aberta pode continuar usando habilidades ou extensões em cache.
- Modelos, geração de imagens, plataformas de design e fluxos internos podem exigir credenciais, serviços ou cotas próprias. A instalação não concede esse acesso.
- O seletor de idioma se aplica ao README do projeto. Os idiomas disponíveis na interface e nos documentos de referência podem variar.
- O repositório inclui uma [imagem para compartilhamento](../../../docs/assets/social-preview.png) e seu [SVG editável](../../../docs/assets/social-preview.svg). O repositório do GitHub ainda usa a prévia de compartilhamento padrão.

## Documentação

| O que você quer fazer | Onde consultar |
| --- | --- |
| Escolher um modo de instalação, configurar regras ou usar extensões do Pi | [Guia de configuração](../../../docs/guide.md) |
| Entender locais de dados e limites de migração | [Especificação de armazenamento](../../../docs/storage.md) |
| Consultar conhecimento, configurar a manutenção ou atualizar uma biblioteca Memory antiga | [Memory](../../../docs/memory.md) |
| Gerenciar tópicos permanentes e especificações compartilhadas | [Contrato de Topic](../../../skills/meta/topic/references/topic-contract.md) |
| Criar ou gerenciar hooks de automação | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [Notas de projeto](../../../docs/rfcs/agent-hooks.md) |
| Verificar a origem de habilidades de terceiros e alterações nos projetos de origem | [Procedimento de integração de habilidades de terceiros](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| Ver o que mudou | [CHANGELOG](../../../CHANGELOG.md) |

## Desenvolvimento e contribuições

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --all --dry-run --json
```

Esses comandos verificam a sintaxe da CLI e mostram uma prévia da instalação. Nenhuma integração é instalada. Para desenvolver localmente, execute `npm link` e depois o instalador. No Pi, é possível executar `pi install .` na raiz do repositório.

O [fluxo de CI](../../../.github/workflows/validate.yml) verifica a CLI no Node.js 18 e 20 e roda a verificação completa no Node.js 22.19.0. `npm run check` inclui a suíte de testes. O selo leva ao estado atual da CI remota.

Relate problemas em [Issues](https://github.com/SSBun/csl-agent-kit/issues). Inclua o ambiente, a versão, os passos para reproduzir e a saída sem dados sensíveis. Pull requests são bem-vindos. Ao alterar um pacote de habilidades, siga [AGENTS.md](../../../AGENTS.md) e execute a verificação de qualidade correspondente. As imagens da marca são SVGs editáveis no repositório sem gráficos de marcas de terceiros.

## Licença

[MIT](../../../LICENSE) · © 2026 CSL. Consulte o `.repository.json` e os arquivos de licença de cada habilidade importada para conhecer a origem e as condições de uso.
