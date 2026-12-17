<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="Logotipo em forma de C do CSL Agent Kit, conectando habilidades e fluxos de trabalho">

# CSL Agent Kit

**Um framework de agentes nativo para Pi.**

Exclusivo para Pi. Gerencie tarefas, subagentes, revisões, memória, regras e sessões.

[![Versão no npm](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 ou posterior](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![Licença MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](https://pi.dev/)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[Início rápido](#início-rápido) · [Catálogo de habilidades](#catálogo-de-habilidades) · [Guia de configuração](../../../docs/guide.md) · [Relatar um problema](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · [简体中文](../zh-CN/README.md) · [繁體中文](../zh-TW/README.md) · [日本語](../ja/README.md) · [한국어](../ko/README.md) · [Deutsch](../de/README.md) · [Français](../fr/README.md) · [Español](../es/README.md) · **Português (Brasil)** · [Русский](../ru/README.md)

</div>

## Exemplos de uso

```text
Use task-plan para planejar esta mudança. Deixe o código do produto intacto por enquanto.
Use task-review para revisar as alterações atuais e apontar problemas sem editar arquivos.
Use agent-rules para listar as regras que se aplicam a este projeto.
```

Essas solicitações são exemplos. O ambiente e o modelo geram as respostas. A saída de ajuda da CLI abaixo omite as cores e o aviso de atualização.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]

Run "csl-agent-kit install --help" for details.
```

## Início rápido

Instale o Pi primeiro. A CLI requer Node.js 18 ou superior.

Confira a prévia da instalação.

```bash
npx @ssbun/csl-agent-kit install --dry-run
```

Instale o pacote diretamente no Pi.

```bash
pi install npm:@ssbun/csl-agent-kit
```

Execute `/reload` no Pi e experimente `/skill:task`.

Se você usa a CLI com frequência, pode instalá-la globalmente.

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

O pacote do npm e o código-fonte atual podem estar em versões diferentes. O selo exibe a versão publicada no npm. Os recursos descritos aqui podem exigir uma cópia mais recente do código. Veja as mudanças no [CHANGELOG](../../../CHANGELOG.md).

As habilidades básicas funcionam sem o CSL Skills. Para adicionar habilidades de desenvolvimento ou de áreas específicas, siga as instruções desse repositório. O instalador separado exige Node.js 22.18 ou superior e, para o Pi, a CLI do Pi. [Guia de instalação (em chinês)](../../guide.md#源码检出与技能安装)

## O que você pode fazer

| Situação | Recursos | Resultado |
| --- | --- | --- |
| Planejar uma mudança | `task-plan`, `task-grill` | Defina o resultado esperado e esclareça as dúvidas antes de alterar o código. |
| Executar tarefas | `task-execute`, `task-queue` | Execute uma tarefa ou coordene várias em sequência. Salve o progresso para continuar depois. |
| Aplicar requisitos comuns a várias tarefas | `task-topic`, `agent-rules`, `agent-sops` | Mantenha especificações duradouras, regras persistentes e procedimentos para situações específicas. |
| Revisar alterações | `task-review` | Receba observações sem editar arquivos. |

O fluxo de tarefas permite preparar um plano, executar um resultado ou coordenar vários resultados. O modo de confirmação padrão mostra o objetivo antes de uma implementação substancial. SOLO reduz confirmações repetidas dentro do escopo autorizado pelo usuário. A revisão depende do risco. Trabalhos complexos ou de alto risco passam por revisão independente quando o ambiente oferece subagentes isolados. Caso contrário, o agente registra e informa a omissão da revisão automática. A autoverificação, a verificação final e as revisões solicitadas explicitamente continuam obrigatórias.

## Session Guard · Supervisione uma exportação CSV no Pi

Carregue a extensão Guard do CSL Agent Kit no Pi e abra o painel com `/guard`. Ao criar o primeiro Guard, pressione Enter para aceitar o nome `supervisor` e descreva o objetivo no chat.

> Supervisione a exportação CSV. Confira se os nomes das colunas correspondem à lista combinada e se um valor com vírgula fica em uma única coluna. Peça minha autorização antes de publicar.

Confirme os critérios e execute `/start` no painel. Use `/check` para consultar o resultado mais recente sem enviar instruções. Se precisar de autorização, volte à sessão principal para decidir.

![Uma das duas verificações do CSV foi concluída e o agente confere o arquivo](../../assets/guard-preview.png)

*Prévia da interface com dados simulados. Os nomes das colunas conferem. Ainda é preciso verificar o valor com vírgula em uma amostra.*

<details>
<summary>Como o Guard verifica os resultados e lida com interrupções</summary>

Quando o agente principal termina um turno ou chega a hora da verificação, o Guard analisa os resultados visíveis. Se o agente principal estiver livre, o Guard pode solicitar a próxima etapa autorizada. O agente principal executa o trabalho.

Cada critério exige evidências. Um relatório de progresso por si só não basta. O Guard pode repetir a verificação após uma falha temporária. Ele aguarda as autorizações necessárias e não reenvia instruções automaticamente quando a entrega é incerta.

![Simulação de resultados de ferramentas, pedido de autorização, erros e nova tentativa](../../assets/guard-activity.png)

*Eventos simulados em `/guard-preview`. A prévia não executa as ferramentas exibidas.*

</details>

O painel do Pi funciona sem o Rex. Você só precisa do Rex para abrir uma janela de terminal separada. A supervisão termina quando a sessão principal é encerrada. [Guia do Session Guard (em chinês)](../../../pi/GUARDS.md)

## Catálogo de habilidades

O diretório [skills/meta](../../../skills/meta/) do código-fonte atual inclui 15 habilidades. Cada link abre o arquivo `SKILL.md` correspondente.

| Categoria | Habilidades |
| --- | --- |
| Tarefas e tópicos | [task](../../../skills/meta/task/SKILL.md), [task-execute](../../../skills/meta/task-execute/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md), [task-plan](../../../skills/meta/task-plan/SKILL.md), [task-queue](../../../skills/meta/task-queue/SKILL.md), [task-review](../../../skills/meta/task-review/SKILL.md), [task-topic](../../../skills/meta/task-topic/SKILL.md) |
| Ferramentas do agente | [agent-guard](../../../skills/meta/agent-guard/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-migration](../../../skills/meta/agent-migration/SKILL.md), [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md) |
| Utilitários | [archive](../../../skills/meta/archive/SKILL.md) |

O [CSL Skills](https://github.com/SSBun/csl-skills#readme) oferece 14 habilidades instaladas separadamente, incluindo `repo-map`, `bug-fix` e `git-conflict`. O hook de commit integrado foi removido. Você ainda pode executar `commit-guard` manualmente a partir dessa coleção. **Repositório privado. É necessário ter permissão de acesso**.

## Configurações comuns

Use estes comandos no Pi com as extensões carregadas.

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings` define o modelo de revisão, o nível de raciocínio e a preferência de confirmação de tarefas. Por padrão, o modelo e o nível de raciocínio vêm da sessão pai. `solo` salva a preferência do projeto atual. `inherit` remove a preferência específica do projeto. Esses comandos do Pi dependem das extensões.

O diretório padrão dos dados do usuário é `~/.csl-agent-kit/`. Use `CSL_AGENT_KIT_HOME` para alterá-lo. O layout previsto para os dados do projeto usa `.csl-agent-kit/`. Antes de mover dados de um espaço de trabalho antigo, verifique o que os componentes de leitura e gravação instalados aceitam e execute a migração explicitamente com `agent-migration`.

Consulte o [guia de configuração](../../../docs/guide.md) e a [especificação de armazenamento](../../../docs/storage.md).

## Suporte e limites

- `archive` salva mensagens selecionadas da sessão atual do Pi. `agent-guard` exige a extensão Guard do Pi.
- Após atualizar, recarregue o ambiente conforme as instruções dele. Uma sessão aberta pode continuar usando habilidades ou extensões em cache.
- Modelos e serviços externos podem exigir credenciais ou cotas próprias. A instalação não concede acesso.
- O seletor de idioma se aplica ao README do projeto. Os idiomas disponíveis na interface e nos documentos de referência podem variar.
- O repositório inclui uma [imagem para compartilhamento](../../../docs/assets/social-preview.png) e seu [SVG editável](../../../docs/assets/social-preview.svg). O repositório do GitHub ainda usa a prévia de compartilhamento padrão.

## Documentação

| O que você quer fazer | Onde consultar |
| --- | --- |
| Escolher um modo de instalação, configurar regras ou usar extensões do Pi | [Guia de configuração](../../../docs/guide.md) |
| Entender locais de dados e limites de migração | [Especificação de armazenamento](../../../docs/storage.md) |
| Gerenciar tópicos permanentes e especificações compartilhadas | [Contrato de Topic](../../../skills/meta/task-topic/references/topic-contract.md) |
| Criar ou gerenciar hooks de automação | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [Notas de projeto](../../../docs/rfcs/agent-hooks.md) |
| Verificar a origem de habilidades de terceiros e alterações nos projetos de origem | [Procedimento de integração de habilidades de terceiros](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| Ver o que mudou | [CHANGELOG](../../../CHANGELOG.md) |

## Desenvolvimento e contribuições

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --dry-run --json
```

Esses comandos verificam a sintaxe da CLI e mostram uma prévia da instalação. Nenhuma integração é instalada. Para desenvolver localmente, execute `npm link` e depois o instalador. No Pi, é possível executar `pi install .` na raiz do repositório.

O [fluxo de CI](../../../.github/workflows/validate.yml) verifica a CLI no Node.js 18 e 20 e roda a verificação completa no Node.js 22.19.0. `npm run check` inclui a suíte de testes. O selo leva ao estado atual da CI remota.

Relate problemas em [Issues](https://github.com/SSBun/csl-agent-kit/issues). Inclua o ambiente, a versão, os passos para reproduzir e a saída sem dados sensíveis. Pull requests são bem-vindos. Ao alterar um pacote de habilidades, siga [AGENTS.md](../../../AGENTS.md) e execute a verificação de qualidade correspondente. As imagens da marca são SVGs editáveis no repositório sem gráficos de marcas de terceiros.

## Licença

[MIT](../../../LICENSE) · © 2026 CSL. Consulte o `.repository.json` e os arquivos de licença de cada habilidade importada para conhecer a origem e as condições de uso.
