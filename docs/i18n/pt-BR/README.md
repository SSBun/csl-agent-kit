<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="Logotipo em forma de C do CSL Agent Kit, conectando habilidades e fluxos de trabalho">

# CSL Agent Kit

*Mesmo que eu já não escreva cada linha de código, ainda preciso entender o que está acontecendo no meu projeto.*

**Acompanhe suas tarefas entre sessões do Pi.**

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

## Três tarefas. Qual delas precisa da sua decisão?

Ontem você decidiu manter a saída JSON. Hoje, ao abrir `/tasks` em outra sessão do Pi, vê duas tarefas bloqueadas. Só uma espera sua decisão.

| Exemplo | Estado | Próximo passo |
| --- | --- | --- |
| `api-fields` | Bloqueada | Escolha a ordem das colunas CSV, `id,name` ou `name,id`. |
| `csv-export` | Bloqueada | Aguarde a definição da ordem e confira a decisão sobre JSON. |
| `fix-label` | Em andamento | Continue a correção do erro de digitação em paralelo. |

[Criar registros sem chamar o modelo (chinês)](../../three-tasks.md) · [Instalar pelo código-fonte (inglês)](../../release-candidate.md)

<details>
<summary>Exemplos de pedidos e ajuda da CLI</summary>


```text
Use task para planejar esta mudança. Deixe o código do produto intacto por enquanto.
Use task para revisar as alterações atuais e apontar problemas sem editar arquivos.
Use agent-rules para listar as regras que se aplicam a este projeto.
```

Essas solicitações são exemplos. O ambiente e o modelo geram as respostas. A saída de ajuda da CLI abaixo omite as cores e o aviso de atualização.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]

Run "csl-agent-kit install --help" for details.
```

</details>

## Início rápido

Este guia descreve o código-fonte. Confira `npm view @ssbun/csl-agent-kit version`. O pacote npm 5.0.0 não inclui as extensões Guard, Memory, Settings e Subagent. [Guia em inglês](../../release-candidate.md)

Memory vem ativada. Em sistemas macOS e Linux compatíveis, um modelo de cerca de 639 MB pode ser baixado na instalação ou na primeira sessão do projeto. Os registros locais ficam em texto simples. Conversas visíveis e evidências do projeto podem ser enviadas ao provedor de modelos configurado. Na instalação e ao executar o Pi, use `CSL_MEMORY_ENABLED=0` para desativar Memory ou `CSL_MEMORY_EMBEDDING=0` para desativar apenas os embeddings. Chamadas adicionais podem gerar custos.

Peça ao Pi que apenas planeje a exportação CSV e registre a decisão de manter o JSON. Abra `/tasks` em outra sessão do mesmo projeto para consultar o progresso e a decisão.

Instale o Pi primeiro. A CLI requer Node.js 18 ou superior.

### Demonstração pelo código-fonte

Siga o [guia de duas sessões (inglês)](../../release-candidate.md) para instalar a cópia local com Memory desativada.

### Pacote publicado no npm

Confira a prévia da instalação. Mesmo com `--dry-run`, o `npx` pode baixar o pacote e executar scripts de instalação.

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
| Planejar uma mudança | `task`, `task-grill` | Defina o resultado esperado e esclareça as dúvidas antes de alterar o código. |
| Executar tarefas | `task` | Execute uma tarefa ou coordene várias em sequência. Salve o progresso para continuar depois. |
| Aplicar requisitos comuns a várias tarefas | `task`, `agent-rules`, `agent-sops` | Mantenha especificações duradouras, regras persistentes e procedimentos para situações específicas. |
| Revisar alterações | `task` | Receba observações sem editar arquivos. |

O fluxo de tarefas permite preparar um plano, executar um resultado ou coordenar vários resultados. O modo de confirmação padrão mostra o objetivo antes de uma implementação substancial. SOLO reduz confirmações repetidas dentro do escopo autorizado pelo usuário. A revisão depende do risco. Tarefas complexas ou de alto risco exigem revisão independente. Se a revisão não puder ser concluída, tente novamente ou mantenha a tarefa bloqueada.

## Session Guard

`/guard` · Mission · Activity · Instructions · History · [Guia do Session Guard (em chinês)](../../../pi/GUARDS.md)

## Catálogo de habilidades

[Pi](../../../package.json) · [skills/meta](../../../skills/meta/) · 9 `SKILL.md`

| Categoria | Habilidades |
| --- | --- |
| Tarefas e tópicos | [task](../../../skills/meta/task/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md) |
| Ferramentas do agente | [agent-guard](../../../skills/meta/agent-guard/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md) |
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

O diretório padrão dos dados do usuário é `~/.csl-agent-kit/`. Use `CSL_AGENT_KIT_HOME` para alterá-lo. O layout previsto para os dados do projeto usa `.csl-agent-kit/`. Antes de mover dados de um espaço de trabalho antigo, verifique o que os componentes de leitura e gravação instalados aceitam e execute a migração explicitamente com [docs/storage.md](../../../docs/storage.md).

Consulte o [guia de configuração](../../../docs/guide.md) e a [especificação de armazenamento](../../../docs/storage.md).

## Suporte e limites

- `archive` salva mensagens selecionadas da sessão atual do Pi. `agent-guard` exige a extensão Guard do Pi.
- Após atualizar, recarregue o ambiente conforme as instruções dele. Uma sessão aberta pode continuar usando habilidades ou extensões em cache.
- Modelos e serviços externos podem exigir credenciais ou cotas próprias. A instalação não concede acesso.
- O seletor de idioma se aplica ao README do projeto. Os idiomas disponíveis na interface e nos documentos de referência podem variar.
- [Imagem do GitHub](../../assets/github-preview.png) · [SVG editável](../../assets/github-preview.svg) · [Kit de imprensa](../../press-kit.md)

## Documentação

| O que você quer fazer | Onde consultar |
| --- | --- |
| Escolher um modo de instalação, configurar regras ou usar extensões do Pi | [Guia de configuração](../../../docs/guide.md) |
| Entender locais de dados e limites de migração | [Especificação de armazenamento](../../../docs/storage.md) |
| Gerenciar tópicos permanentes e especificações compartilhadas | [Contrato de Topic](../../../skills/meta/task/references/operations.md) |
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
