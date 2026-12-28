<div align="center">

<img src="../../../docs/assets/logo.svg" width="104" height="104" alt="Logotipo en forma de C de CSL Agent Kit que conecta habilidades y flujos de trabajo">

# CSL Agent Kit

*Aunque ya no escriba cada línea de código, sigo necesitando entender qué está pasando en mi proyecto.*

**Sigue el progreso de tus tareas entre sesiones de Pi.**

Exclusivo para Pi. Gestiona tareas, subagentes, revisiones, memoria, reglas y sesiones.

[![Versión de npm](https://img.shields.io/npm/v/%40ssbun%2Fcsl-agent-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@ssbun/csl-agent-kit)
[![CI](https://img.shields.io/github/actions/workflow/status/SSBun/csl-agent-kit/validate.yml?branch=main&style=flat-square&logo=github&label=CI)](https://github.com/SSBun/csl-agent-kit/actions/workflows/validate.yml)
[![Node.js 18 o posterior](https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white)](../../../package.json)
[![Licencia MIT](https://img.shields.io/github/license/SSBun/csl-agent-kit?style=flat-square&color=blue)](../../../LICENSE)

[![Pi](https://img.shields.io/badge/Pi-Extensions-73E1D2?style=flat-square)](https://pi.dev/)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-Open_Standard-FF78A5?style=flat-square)](https://agentskills.io)

[Inicio rápido](#inicio-rápido) · [Catálogo de habilidades](#catálogo-de-habilidades) · [Guía de configuración](../../../docs/guide.md) · [Notificar un problema](https://github.com/SSBun/csl-agent-kit/issues)

[English](../../../README.md) · [简体中文](../zh-CN/README.md) · [繁體中文](../zh-TW/README.md) · [日本語](../ja/README.md) · [한국어](../ko/README.md) · [Deutsch](../de/README.md) · [Français](../fr/README.md) · **Español** · [Português (Brasil)](../pt-BR/README.md) · [Русский](../ru/README.md)

</div>

## Tres tareas. ¿Cuál necesita tu decisión?

Ayer decidiste mantener la salida JSON. Hoy abres `/tasks` en otra sesión de Pi y ves dos tareas bloqueadas. Solo una necesita tu decisión.

| Ejemplo | Estado | Siguiente paso |
| --- | --- | --- |
| `api-fields` | Bloqueada | Elige el orden de las columnas CSV, `id,name` o `name,id`. |
| `csv-export` | Bloqueada | Espera a que se confirme el orden y revisa la decisión sobre JSON. |
| `fix-label` | En curso | Sigue corrigiendo la errata de forma independiente. |

[Crear los registros sin llamar al modelo (chino)](../../three-tasks.md) · [Instalar desde el código fuente (inglés)](../../release-candidate.md)

<details>
<summary>Ejemplos de solicitudes y ayuda de la CLI</summary>


```text
Usa task para preparar un plan de implementación de este cambio. Deja el código del producto intacto por ahora.
Usa task para revisar mis cambios y señalar problemas sin modificar archivos.
Usa agent-rules para enumerar las reglas aplicables a este proyecto.
```

Estas solicitudes son ejemplos. El entorno y el modelo generan las respuestas. La salida de ayuda de la CLI que se muestra abajo omite el color y el aviso de actualización.

```console
$ csl-agent-kit --help
Usage:
  csl-agent-kit install [options]

Run "csl-agent-kit install --help" for details.
```

</details>

## Inicio rápido

Esta guía describe el código fuente. Consulta `npm view @ssbun/csl-agent-kit version`. El paquete npm 5.0.0 carece de las extensiones Guard, Memory, Settings y Subagent. [Guía en inglés](../../release-candidate.md)

Memory está activa por defecto. En macOS y Linux compatibles puede descargarse un modelo de unos 639 MB al instalar o iniciar la primera sesión del proyecto. Los registros locales se guardan en texto plano. Las conversaciones visibles y las pruebas del proyecto pueden enviarse al proveedor de modelos configurado. Al instalar y ejecutar Pi, usa `CSL_MEMORY_ENABLED=0` para desactivar Memory o `CSL_MEMORY_EMBEDDING=0` para desactivar solo los embeddings. Las llamadas adicionales pueden tener coste.

Pide a Pi que solo planifique la exportación CSV y registre la decisión de conservar JSON. Abre `/tasks` en otra sesión del mismo proyecto para consultar el progreso y la decisión.

Instala Pi primero. La CLI requiere Node.js 18 o posterior.

### Demostración desde el código fuente

Sigue la [guía de dos sesiones (inglés)](../../release-candidate.md) para instalar la copia local con Memory desactivada.

### Paquete publicado en npm

Previsualiza la instalación. Incluso con `--dry-run`, `npx` puede descargar el paquete y ejecutar scripts de instalación.

```bash
npx @ssbun/csl-agent-kit install --dry-run
```

Instala el paquete directamente en Pi.

```bash
pi install npm:@ssbun/csl-agent-kit
```

Ejecuta `/reload` en Pi y prueba `/skill:task`.

Si usas la CLI con frecuencia, puedes instalarla globalmente.

```bash
npm install -g @ssbun/csl-agent-kit
csl-agent-kit install
```

El paquete de npm y el código fuente actual pueden tener versiones distintas. La insignia muestra la versión publicada en npm. Algunas funciones de esta página pueden requerir código más reciente. Consulta los cambios en el [CHANGELOG](../../../CHANGELOG.md).

Las habilidades básicas funcionan sin CSL Skills. Para añadir habilidades de desarrollo o especializadas, sigue las instrucciones de ese repositorio. Su instalador requiere Node.js 22.18 o posterior y, para Pi, la CLI de Pi. [Guía de instalación (en chino)](../../guide.md#源码检出与技能安装)

## Qué puedes hacer

| Situación | Funciones | Resultado |
| --- | --- | --- |
| Planificar un cambio | `task`, `task-grill` | Define el resultado esperado y resuelve las dudas antes de modificar el código. |
| Ejecutar tareas | `task` | Realiza una tarea o coordina varias en orden. Guarda el progreso para continuar más tarde. |
| Aplicar requisitos comunes a varias tareas | `task`, `agent-rules`, `agent-sops` | Mantén especificaciones duraderas, reglas persistentes y procedimientos para cada situación. |
| Revisar cambios | `task` | Recibe observaciones sin modificar archivos. |

El flujo de tareas permite preparar un plan, ejecutar un resultado o coordinar varios resultados. El modo de confirmación predeterminado muestra el objetivo antes de una implementación sustancial. SOLO reduce las confirmaciones repetidas dentro del alcance autorizado por el usuario. La revisión se asigna según el riesgo. Las tareas complejas o de alto riesgo requieren revisión independiente. Si no se completa, hay que reintentarla o mantener la tarea bloqueada.

## Session Guard

`/guard` · Mission · Activity · Instructions · History · [Guía de Session Guard (en chino)](../../../pi/GUARDS.md)

## Catálogo de habilidades

[Pi](../../../package.json) · [skills/meta](../../../skills/meta/) · 9 `SKILL.md`

| Categoría | Habilidades |
| --- | --- |
| Tareas y temas | [task](../../../skills/meta/task/SKILL.md), [task-grill](../../../skills/meta/task-grill/SKILL.md), [task-mode](../../../skills/meta/task-mode/SKILL.md) |
| Herramientas del agente | [agent-guard](../../../skills/meta/agent-guard/SKILL.md), [agent-hooks](../../../skills/meta/agent-hooks/SKILL.md), [agent-memory](../../../skills/meta/agent-memory/SKILL.md), [agent-rules](../../../skills/meta/agent-rules/SKILL.md), [agent-sops](../../../skills/meta/agent-sops/SKILL.md) |
| Utilidades | [archive](../../../skills/meta/archive/SKILL.md) |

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

El directorio de datos del usuario es `~/.csl-agent-kit/` de forma predeterminada y se puede configurar con `CSL_AGENT_KIT_HOME`. Los datos del proyecto tienen como destino `.csl-agent-kit/`. Antes de mover datos de un espacio de trabajo antiguo, comprueba qué admiten los componentes de lectura y escritura instalados y usa [docs/storage.md](../../../docs/storage.md) para una migración explícita.

Consulta la [guía de configuración](../../../docs/guide.md) y la [especificación de almacenamiento](../../../docs/storage.md).

## Compatibilidad y límites

- `archive` guarda los mensajes seleccionados de la sesión actual de Pi. `agent-guard` requiere la extensión Guard de Pi.
- Después de actualizar, recarga el entorno según sus instrucciones. Una sesión abierta puede seguir usando habilidades o extensiones en caché.
- Los modelos y servicios externos pueden requerir credenciales o cuotas adicionales. La instalación no concede acceso.
- El selector de idioma se aplica al README del proyecto. Los idiomas de la interfaz y de los documentos de referencia pueden variar.
- [Imagen de GitHub](../../assets/github-preview.png) · [SVG editable](../../assets/github-preview.svg) · [Material de prensa](../../press-kit.md)

## Documentación

| Qué quieres hacer | Dónde consultar |
| --- | --- |
| Elegir un modo de instalación, configurar reglas o usar las extensiones de Pi | [Guía de configuración](../../../docs/guide.md) |
| Entender dónde están los datos y los límites de migración | [Especificación de almacenamiento](../../../docs/storage.md) |
| Gestionar temas a largo plazo y especificaciones compartidas | [Contrato de Topic](../../../skills/meta/task/references/operations.md) |
| Crear o gestionar hooks de automatización | [Agent Hooks](../../../skills/meta/agent-hooks/SKILL.md), [Notas de diseño](../../../docs/rfcs/agent-hooks.md) |
| Verificar el origen de las habilidades de terceros y los cambios en el código de origen | [Procedimiento de integración de habilidades de terceros](../../../.agents/skills/integrate-third-skills/SKILL.md) |
| Consultar los cambios | [CHANGELOG](../../../CHANGELOG.md) |

## Desarrollo y contribuciones

```bash
git clone https://github.com/SSBun/csl-agent-kit.git
cd csl-agent-kit
npm install
node --check bin/csl-agent-kit.js
node bin/csl-agent-kit.js install --dry-run --json
```

Estos comandos comprueban la sintaxis de la CLI y previsualizan la instalación. No instalan integraciones. Para desarrollar en local, ejecuta `npm link` y luego el instalador. En Pi puedes ejecutar `pi install .` desde la raíz del repositorio.

El [flujo de CI](../../../.github/workflows/validate.yml) ejecuta comprobaciones de la CLI en Node.js 18 y 20, y la comprobación completa en Node.js 22.19.0. `npm run check` incluye la batería de pruebas. La insignia enlaza al estado actual de la CI remota.

Informa de los problemas en [Issues](https://github.com/SSBun/csl-agent-kit/issues). Incluye el entorno, la versión, los pasos para reproducir el problema y la salida sin datos sensibles. Las pull requests son bienvenidas. Si modificas un paquete de habilidades, sigue [AGENTS.md](../../../AGENTS.md) y ejecuta su comprobación de calidad. Los recursos de marca son SVG editables en el repositorio y no incluyen gráficos de marcas de terceros.

## Licencia

[MIT](../../../LICENSE) · © 2026 CSL. Consulta el archivo `.repository.json` y los archivos de licencia de cada habilidad importada para conocer su origen y sus condiciones.
