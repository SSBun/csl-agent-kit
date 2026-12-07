<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="Logotipo en forma de C de CSL Agent Kit que conecta habilidades y flujos de trabajo">

# CSL Agent Kit

**Añade habilidades, reglas y flujos de tareas a tu agente de programación.**

Un conjunto de herramientas personal para Claude Code, Codex, Cursor y Pi. Usa habilidades por separado o instala la gestión de tareas, las reglas, los procedimientos operativos estándar (SOP) y las extensiones de Pi.

[![Versión de npm](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 o posterior](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![Licencia MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Claude Code](https://img.shields.io/badge/Claude_Code-Integration-D97757?style=flat-square&logo=claude&logoColor=white)](#elige-un-entorno)
[![Codex](https://img.shields.io/badge/Codex-Integration-412991?style=flat-square)](#elige-un-entorno)
[![Cursor](https://img.shields.io/badge/Cursor-Integration-181717?style=flat-square)](#elige-un-entorno)
[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](#elige-un-entorno)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[Inicio rápido](#inicio-rápido) · [Elige un entorno](#elige-un-entorno) · [Catálogo de habilidades](#catálogo-de-habilidades) · [Guía de configuración](../../../docs/guide.md) · [Notificar un problema](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · [简体中文](../zh-CN/README.md) · [繁體中文](../zh-TW/README.md) · [日本語](../ja/README.md) · [한국어](../ko/README.md) · [Deutsch](../de/README.md) · [Français](../fr/README.md) · **Español** · [Português (Brasil)](../pt-BR/README.md) · [Русский](../ru/README.md)

</div>

## Ejemplos de uso

Tras la instalación, describe lo que quieres hacer en un agente compatible con habilidades o invoca una por su nombre.

```text
Usa repo-map para encontrar los puntos de entrada, módulos principales y relaciones de llamadas de este repositorio.
Usa bug-fix para encontrar y corregir la causa de esta excepción.
Usa task-plan para preparar un plan de implementación de este cambio. Deja el código del producto intacto por ahora.
```

Estas solicitudes son ejemplos. El entorno y el modelo generan las respuestas. La salida de ayuda de la CLI que se muestra abajo omite el color y el aviso de actualización.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]
  csl-agent-kit memory <command> [options]

Run "csl-agent-kit install --help" or "csl-agent-kit memory --help" for details.
```

## Inicio rápido

La CLI requiere **Node.js 18 o posterior**. Instala el agente por separado. Las extensiones requieren un entorno Pi compatible. La compatibilidad de cada extensión depende del entorno de ejecución.

Previsualiza la instalación.

```bash
npx @ssbun/csl-agent-kit install --all --dry-run
```

Una vez elegido el destino, ejecuta el instalador interactivo.

```bash
npx @ssbun/csl-agent-kit install
```

El instalador ofrece un complemento local de Cursor, un complemento de Codex y un paquete de Pi. Puede crear o actualizar integraciones, enlaces y registros, y ejecutar comandos del entorno. La opción `--dry-run` solo muestra el plan. La selección se guarda en el directorio de datos del usuario y se preselecciona la próxima vez. Tras la instalación, recarga el entorno según sus instrucciones y prueba una habilidad de los ejemplos anteriores.

Si usas la CLI con frecuencia, puedes instalarla globalmente.

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

El paquete de npm y el código fuente actual pueden tener versiones distintas. La insignia muestra la versión publicada en npm. Algunas funciones de esta página pueden requerir código más reciente. Consulta los cambios en el [CHANGELOG](../../../CHANGELOG.md).

## Elige un entorno

| Entorno | Instalación | Uso y límites |
| --- | --- | --- |
| Claude Code | Comandos del catálogo de complementos que se muestran abajo | Invoca las habilidades con `/csl:<skill-name>`. Admite hooks del ciclo de vida. |
| Codex | `csl-agent-kit install --target codex-plugin` | Instala el complemento de la raíz del repositorio con habilidades compartidas y hooks del ciclo de vida. |
| Cursor | `csl-agent-kit install --target cursor` | Ejecuta `Developer: Reload Window` después de instalar. Esta integración no admite la inyección de contexto en las solicitudes. |
| Pi | `csl-agent-kit install --target pi` | El comando nativo es `/skill:<skill-name>`. Las extensiones añaden alias de comandos, un puente de contexto y un panel de configuración. |

Instala el complemento de Claude Code desde su catálogo de complementos.

```text
/plugin marketplace add SSBun/csl-agent-kit
/plugin install csl@SSBun-csl-agent-kit
```

Para instalar solo habilidades, usa la [CLI de Agent Skills](https://skills.sh/) independiente.

```bash
npx skills add SSBun/csl-agent-kit --list
npx skills add SSBun/csl-agent-kit --skill repo-map -a codex -g -y
```

Cambia `-a codex` por la opción de tu entorno, por ejemplo `-a cursor`. Este método solo instala las habilidades. Instala el complemento completo por separado para usar hooks y extensiones de Pi. Conserva una sola copia de cada habilidad para evitar que se cargue la versión equivocada. Consulta la [guía de configuración](../../../docs/guide.md#安装选项) para conocer más opciones de instalación.

## Qué puedes hacer

| Situación | Funciones | Resultado |
| --- | --- | --- |
| Explorar un repositorio desconocido o diagnosticar un fallo | `repo-map`, `bug-fix`, `git-conflict` | Usa los puntos de entrada, las llamadas y los errores observados para entender el código o resolver el problema. |
| Interrumpir el trabajo y reanudarlo después | `task`, `task-plan`, `task-queue` | Guarda los objetivos, el progreso, las evidencias y las notas para retomar el trabajo en los registros de tareas. |
| Aplicar requisitos comunes a varias tareas | `topic`, `agent-rules`, `agent-sops` | Mantén especificaciones duraderas, reglas persistentes y procedimientos para cada situación. |
| Reutilizar conocimientos entre tareas | `agent-memory` | Consulta el conocimiento actual en archivos Markdown del usuario y del proyecto. Pi permite mantenerlo en segundo plano. |
| Verificar y entregar habilidades | `task-review`, `skill-quality`, `commit-guard` | Revisa resultados, ejecuta comprobaciones deterministas de paquetes de habilidades y evita que las notas temporales de revisión entren en los commits. |

El flujo de tareas permite preparar un plan, ejecutar un resultado o coordinar varios resultados. El modo de confirmación predeterminado muestra el objetivo antes de una implementación sustancial. SOLO reduce las confirmaciones repetidas dentro del alcance autorizado por el usuario. La revisión se asigna según el riesgo. El trabajo complejo o de alto riesgo exige una revisión independiente y un entorno compatible con subagentes.

## Catálogo de habilidades

Las habilidades compartidas siguen el estándar abierto [Agent Skills](https://agentskills.io). El entorno descubre las habilidades activas mediante los archivos `SKILL.md` de los directorios finales en [skills](../../../skills/). La invocación depende del entorno.

| Categoría | Habilidades |
| --- | --- |
| Comprensión y explicación | [repo-map](../../../skills/dev/repo-map/SKILL.md), [project-index](../../../skills/dev/project-index/SKILL.md), [tldr](../../../skills/dev/tldr/SKILL.md), [align](../../../skills/dev/align/SKILL.md), [eli5](../../../skills/dev/eli5/SKILL.md) |
| Desarrollo y colaboración | [brainstorming](../../../skills/dev/brainstorming/SKILL.md), [bug-fix](../../../skills/dev/bug-fix/SKILL.md), [git-conflict](../../../skills/dev/git-conflict/SKILL.md), [code-inline-review](../../../skills/dev/code-inline-review/SKILL.md), [commit-guard](../../../skills/dev/commit-guard/SKILL.md) |
| Tareas y temas | [task](../../../skills/meta/task/SKILL.md), [task-plan](../../../skills/meta/task-plan/SKILL.md), [task-queue](../../../skills/meta/task-queue/SKILL.md), [task-review](../../../skills/meta/task-review/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md), [topic](../../../skills/meta/topic/SKILL.md) |
| Reglas y datos | [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-migration](../../../skills/meta/agent-migration/SKILL.md), [archive](../../../skills/meta/archive/SKILL.md), [skill-quality](../../../skills/meta/skill-quality/SKILL.md) |
| Gráficos y diseño | [beautiful-mermaid](../../../skills/dev/beautiful-mermaid/SKILL.md), [create-app-icon](../../../skills/domain/create-app-icon/SKILL.md), [figma-describe](../../../skills/domain/figma-describe/SKILL.md) |
| Procesos internos | [venom-cli](../../../skills/domain/venom-cli/SKILL.md), [yunxiao](../../../skills/domain/yunxiao/SKILL.md) — Estas habilidades requieren herramientas, cuentas y permisos de Zhihu. |

`code-inline-review` agrega notas temporales de revisión al código fuente solo cuando se solicita. `archive` guarda un intervalo seleccionado de mensajes visibles de la sesión de Pi actual. `deliberate`, `adversarial-review`, `analyze-project`, `release` y `zhihu` figuran en el [archivo](../../../deprecated/README.md). Las implementaciones archivadas de `deliberate` y `adversarial-review` siguen pendientes de entrar en `main`. La habilidad habitual `task-review` sigue disponible.

La habilidad independiente `task-execute` y el nombre `task-topic` requieren una copia del código que incluya la actualización del flujo de tareas. El catálogo enlaza a las entradas actuales de `main`.

## Ajustes habituales

Usa estos comandos en Pi una vez cargadas las extensiones.

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings` configura el modelo de revisión, el nivel de razonamiento y la confirmación de tareas. El modelo y el nivel se heredan de la sesión padre por defecto. `solo` cambia la preferencia guardada para el proyecto actual. `inherit` elimina el ajuste específico del proyecto. Estos comandos de Pi requieren las extensiones.

Para usar Session Guard, carga la extensión Guard de CSL Agent Kit en Pi. `/guard create` inicia un Guard con su propio demonio, sesión y temporizador. `/guard` abre el selector. Los Guards comparten un panel con las tareas y los temas. La primera versión usa Rex para ver su terminal. Consulta la [guía de Session Guard](../../../pi/GUARDS.md) para conocer su uso, ciclo de vida y límites de compatibilidad.

El directorio de datos del usuario es `~/.csl-agent-kit/` de forma predeterminada y se puede configurar con `CSL_AGENT_KIT_HOME`. Los datos del proyecto tienen como destino `.csl-agent-kit/`. Antes de mover datos de un espacio de trabajo antiguo, comprueba qué admiten los componentes de lectura y escritura instalados y usa `agent-migration` para una migración explícita. Los formatos antiguos de Memory permanecen en modo de solo lectura y requieren una actualización explícita. Memory no importa automáticamente los antiguos Context/Lessons ni crea copias de seguridad históricas.

Consulta la [guía de configuración](../../../docs/guide.md), la [especificación de almacenamiento](../../../docs/storage.md) y la [documentación de Memory](../../../docs/memory.md).

## Compatibilidad y límites

- Este conjunto de herramientas personal incluye habilidades generales y procesos internos. Elige las habilidades que se ajusten a tu trabajo.
- La inyección de contexto, los comandos y las herramientas varían según el entorno. Pi admite el mantenimiento en segundo plano de la memoria de sesión.
- Después de actualizar, recarga el entorno según sus instrucciones. Una sesión abierta puede seguir usando habilidades o extensiones en caché.
- Los modelos, la generación de imágenes, las plataformas de diseño y los procesos internos pueden requerir credenciales, servicios o cuotas adicionales. La instalación no concede ese acceso.
- El selector de idioma se aplica al README del proyecto. Los idiomas de la interfaz y de los documentos de referencia pueden variar.
- El repositorio contiene una [imagen para compartir](../../../docs/assets/social-preview.png) y su [SVG editable](../../../docs/assets/social-preview.svg). El repositorio de GitHub sigue usando la vista previa predeterminada.

## Documentación

| Qué quieres hacer | Dónde consultar |
| --- | --- |
| Elegir un modo de instalación, configurar reglas o usar las extensiones de Pi | [Guía de configuración](../../../docs/guide.md) |
| Entender dónde están los datos y los límites de migración | [Especificación de almacenamiento](../../../docs/storage.md) |
| Buscar conocimiento, configurar el mantenimiento o actualizar un Memory antiguo | [Memory](../../../docs/memory.md) |
| Gestionar temas a largo plazo y especificaciones compartidas | [Contrato de Topic](../../../skills/meta/topic/references/topic-contract.md) |
| Crear o gestionar hooks de automatización | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [Notas de diseño](../../../docs/rfcs/agent-hooks.md) |
| Verificar el origen de las habilidades de terceros y los cambios en el código de origen | [Procedimiento de integración de habilidades de terceros](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| Consultar los cambios | [CHANGELOG](../../../CHANGELOG.md) |

## Desarrollo y contribuciones

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --all --dry-run --json
```

Estos comandos comprueban la sintaxis de la CLI y previsualizan la instalación. No instalan integraciones. Para desarrollar en local, ejecuta `npm link` y luego el instalador. En Pi puedes ejecutar `pi install .` desde la raíz del repositorio.

El [flujo de CI](../../../.github/workflows/validate.yml) ejecuta comprobaciones de la CLI en Node.js 18 y 20, y la comprobación completa en Node.js 22.19.0. `npm run check` incluye la batería de pruebas. La insignia enlaza al estado actual de la CI remota.

Informa de los problemas en [Issues](https://github.com/SSBun/csl-agent-kit/issues). Incluye el entorno, la versión, los pasos para reproducir el problema y la salida sin datos sensibles. Las pull requests son bienvenidas. Si modificas un paquete de habilidades, sigue [AGENTS.md](../../../AGENTS.md) y ejecuta su comprobación de calidad. Los recursos de marca son SVG editables en el repositorio y no incluyen gráficos de marcas de terceros.

## Licencia

[MIT](../../../LICENSE) · © 2026 CSL. Consulta el archivo `.repository.json` y los archivos de licencia de cada habilidad importada para conocer su origen y sus condiciones.
