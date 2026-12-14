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
Usa task-plan para preparar un plan de implementación de este cambio. Deja el código del producto intacto por ahora.
Usa task-review para revisar mis cambios y señalar problemas sin modificar archivos.
Usa agent-rules para enumerar las reglas aplicables a este proyecto.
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

**Versión** · Tras la separación, el paquete básico incluirá 16 habilidades. La rama actual aún incluye habilidades de desarrollo y especializadas y usa `task` y `topic`.

Las habilidades básicas funcionan sin CSL Skills. Para añadir habilidades de desarrollo o especializadas, sigue las instrucciones de ese repositorio. Su instalador requiere Node.js 22.18 o posterior y, para Pi, la CLI de Pi. [Guía de instalación (en chino)](../../guide.md#源码检出与技能安装)

## Qué puedes hacer

| Situación | Funciones | Resultado |
| --- | --- | --- |
| Planificar un cambio | `task-plan`, `task-grill` | Define el resultado esperado y resuelve las dudas antes de modificar el código. |
| Ejecutar tareas | `task`, `task-queue` | Realiza una tarea o coordina varias en orden. Guarda el progreso para continuar más tarde. |
| Aplicar requisitos comunes a varias tareas | `topic`, `agent-rules`, `agent-sops` | Mantén especificaciones duraderas, reglas persistentes y procedimientos para cada situación. |
| Revisar cambios | `task-review`, `skill-quality` | Recibe observaciones sin modificar archivos. Comprueba los paquetes de habilidades por separado con `skill-quality`. |

El flujo de tareas permite preparar un plan, ejecutar un resultado o coordinar varios resultados. El modo de confirmación predeterminado muestra el objetivo antes de una implementación sustancial. SOLO reduce las confirmaciones repetidas dentro del alcance autorizado por el usuario. La revisión se asigna según el riesgo. El trabajo complejo o de alto riesgo exige una revisión independiente y un entorno compatible con subagentes.

## Session Guard · Supervisar una exportación CSV en Pi

> **Versión** · Esta sección presenta la próxima versión. Para la versión actual, consulta [Guía de Session Guard (en chino)](../../../pi/GUARDS.md) · `/guard create` · `/guard chat`

Carga la extensión Guard de CSL Agent Kit en Pi y abre el panel con `/guard`. Al crear el primer Guard, pulsa Intro para aceptar el nombre `supervisor` y describe el objetivo en el chat.

> Supervisa la exportación CSV. Comprueba que los nombres de las columnas coincidan con la lista acordada y que un valor con una coma se mantenga en una sola columna. Pídeme permiso antes de publicar.

Confirma los criterios y ejecuta `/start` en el panel. Usa `/check` para consultar el último resultado sin enviar instrucciones. Si hace falta autorización, vuelve a la sesión principal para decidir.

![Se ha verificado una de las dos condiciones del CSV y el agente revisa el archivo](../../assets/guard-preview.png)

*Vista previa del diseño con datos simulados. Los nombres de las columnas coinciden. Falta comprobar el valor con coma en una muestra.*

<details>
<summary>Cómo verifica Guard los resultados y gestiona las interrupciones</summary>

Cuando el agente principal termina su turno o llega la hora de la revisión, Guard examina los resultados visibles. Si el agente principal está libre, Guard puede pedirle que ejecute el siguiente paso autorizado. El agente principal realiza el trabajo.

Cada criterio requiere pruebas. Un informe de progreso por sí solo no basta. Guard puede volver a comprobar el estado tras un fallo temporal. Espera las autorizaciones necesarias y no reenvía automáticamente instrucciones si hay dudas sobre su entrega.

![Simulación de resultados de herramientas, solicitud de permiso, errores y reintento](../../assets/guard-activity.png)

*Eventos simulados en `/guard-preview`. La vista previa no ejecuta las herramientas que aparecen en la imagen.*

</details>

El panel de Pi funciona sin Rex. Solo necesitas Rex para abrir una terminal aparte. La supervisión termina al cerrar la sesión principal. [Guía de Session Guard (en chino)](../../../pi/GUARDS.md)

## Catálogo de habilidades

Tras la separación, el paquete básico incluirá 16 habilidades. La rama actual aún incluye habilidades de desarrollo y especializadas y usa `task` y `topic`. [Habilidades actuales](../../../skills/)

| Categoría | Habilidades |
| --- | --- |
| Tareas y temas | [task](../../../skills/meta/task/SKILL.md), `task-execute`, [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md), [task-plan](../../../skills/meta/task-plan/SKILL.md), [task-queue](../../../skills/meta/task-queue/SKILL.md), [task-review](../../../skills/meta/task-review/SKILL.md), `task-topic` |
| Herramientas del agente | [agent-guard](../../../skills/meta/agent-guard/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-migration](../../../skills/meta/agent-migration/SKILL.md), [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md) |
| Utilidades | [archive](../../../skills/meta/archive/SKILL.md), [skill-quality](../../../skills/meta/skill-quality/SKILL.md) |

**Versión** · Esta sección presenta la próxima versión. Para la versión actual, consulta [Habilidades actuales](../../../skills/)

[CSL Skills](https://github.com/SSBun/csl-skills#readme) ofrece 14 habilidades que se instalan por separado, entre ellas `repo-map`, `bug-fix` y `git-conflict`. Se ha eliminado el hook de commit integrado. Puedes seguir ejecutando `commit-guard` manualmente desde esa colección. **Repositorio privado. Se requiere permiso de acceso**.

## Ajustes habituales

Usa estos comandos en Pi una vez cargadas las extensiones.

```text
/csl-settings
/task-mode
/task-mode project solo
/task-mode project inherit
```

`/csl-settings` configura el modelo de revisión, el nivel de razonamiento y la confirmación de tareas. El modelo y el nivel se heredan de la sesión padre por defecto. `solo` cambia la preferencia guardada para el proyecto actual. `inherit` elimina el ajuste específico del proyecto. Estos comandos de Pi requieren las extensiones.

El directorio de datos del usuario es `~/.csl-agent-kit/` de forma predeterminada y se puede configurar con `CSL_AGENT_KIT_HOME`. Los datos del proyecto tienen como destino `.csl-agent-kit/`. Antes de mover datos de un espacio de trabajo antiguo, comprueba qué admiten los componentes de lectura y escritura instalados y usa `agent-migration` para una migración explícita. Los formatos antiguos de Memory permanecen en modo de solo lectura y requieren una actualización explícita. Memory no importa automáticamente los antiguos Context/Lessons ni crea copias de seguridad históricas.

Consulta la [guía de configuración](../../../docs/guide.md), la [especificación de almacenamiento](../../../docs/storage.md) y la [documentación de Memory](../../../docs/memory.md).

## Compatibilidad y límites

- `archive` guarda los mensajes seleccionados de la sesión actual de Pi. `agent-guard` requiere la extensión Guard de Pi.
- La inyección de contexto, los comandos y las herramientas varían según el entorno. Pi admite el mantenimiento en segundo plano de la memoria de sesión.
- Después de actualizar, recarga el entorno según sus instrucciones. Una sesión abierta puede seguir usando habilidades o extensiones en caché.
- Los modelos y servicios externos pueden requerir credenciales o cuotas adicionales. La instalación no concede acceso.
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
