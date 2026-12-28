---
legacy: true
task_id: rename-task-core-lib
reason: historical
source_sha256: bc3ef3588c51668905e36587ee92046657b3211b2077dac3c180620d26695c92
---

# 将 Task 共享运行层改名为 task-core-lib

**归档原因**　历史导入记录　·　**原状态**　Completed (2026-12-07 18:32)　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/rename-task-core-lib/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/rename-task-core-lib/original.md)

```
# 将 Task 共享运行层改名为 task-core-lib

| Field | Value |
| --- | --- |
| Status | Completed (2026-12-07 18:32) |
| Artifacts | [Artifacts](../artifacts/rename-task-core-lib/) |
| Kind | Task |

## Scope

将共享运行层目录 skills/meta/csl-tasks 改为 skills/meta/task-core-lib；保留内部 shared/lib、shared/scripts、shared/protocols 层次和文件内容。同步活动消费者的目录路径与当前文档名称，不更改 CLI 文件名/命令、Pi 面板标识、配置语义或任务数据格式。不批量改写历史分析、已完成任务、旧审查证据或无关工作区改动；本任务不运行单元/项目测试或模型行为回放。

## Decisions

1. 用户已用 yes 接受上一轮完整命名建议：使用 task-core-lib（非 taks），仅改最外层名称并同步引用，内部层次与任务数据格式保持原状。
2. csl-tasks.js 仍是 CLI 文件名，csl-tasks 面板 key 和旧命令排除检查保留；不对所有同名字串进行无差别替换，也不创建旧目录兼容别名。
3. 验证采用目录逐文件内容比较、静态路径/模块解析、语法检查、只读 CLI 和现有 Skill Quality；测试文件只更新引用，不执行其测试主体。

## Plan

1. 冻结实际路径与内容身份，复查机械替换清单、源目录移除和历史材料边界。
2. 记录本次 R1 四项依据与最终验证，完成原任务并回读状态。

## Execution Log

### 001 — 范围与基线

已创建并激活原子改名任务，真实 task_focus 绑定成功。核对目标目录不存在、源目录含 15 个文件；42 个当前基线文件保存于本机临时目录 `/var/folders/lr/zrjft2s57_38p9t1ctj4_57m0000gn/T/rename-task-core-lib-before-4lm6nm4m/`。活动路径包含普通字符串、正则中的转义斜线和 path.join 目录分段，需分别精确更新。

已识别不应改写的 csl-tasks.js 文件名、Pi WIDGET_KEY、测试临时目录前缀、包脚本中的既有测试文件名及带日期的历史分析。当前工作区已有其他任务的未提交改动，基线按实际字节保留，不将整体 git diff 归于本任务。JS/TS 使用现有局部风格，Code Style 当前仅提供 Swift 专项参考；本次不做代码风格重排。

### 002 — 目录及活动引用已更新

已将目录移动到 skills/meta/task-core-lib。逐文件比较确认原 15 个内部文件字节完全一致，内部层次、CLI 文件名与核心实现未改。27 个直接消费者的当前内容与基线应用获准路径替换后的结果完全一致，没有其他正文或行为变化。

活动引用覆盖 Pi 面板/设置、Hook、归档入口、评测脚本、技能说明、当前指南和测试读取路径；正则转义路径及 path.join 分段已同步。全局残余 csl-tasks 字串均为保留的 CLI/测试文件名、面板 key、排除检查或历史分析，不再包含活动旧目录路径。通过新 CLI 的 check、validate 和两个帮助入口实际执行成功；未运行单元/项目测试。

### 003 — 获准检查结果

十个受影响 Skill 包的 Skill Quality 均 0 失败；八包仍有既有初始体积警告，未为预算改写内容。21 份 JS/MJS 文件 node --check 通过（仅语法，不执行测试主体）；新路径下七个共享库全部实际加载，Pi/Hook/归档十条直接或动态导入路径解析成功。新 CLI check/validate、Task Mode 帮助和实际 Contract Hook 输出均成功。

项目评测布局校验与 evaluator validate 返回 valid，覆盖 61 个场景、122 份夹具的结构，不等于执行模型行为。14 个指向新目录的 Markdown 链接存在；npm pack dry-run（禁用脚本）包含新目录的 15 个文件、旧目录 0 文件。全局定向搜索仅剩有意保留的内部文件名/面板 key/排除检查/历史分析，无活动旧目录引用。

[rename-manifest.json](../artifacts/rename-task-core-lib/evidence/rename-manifest.json) 记录 15 份逐字节保真的移动与 27 份精确路径替换，未观察到额外差异；scoped git diff --check 通过。源码变更是可逆机械改名，无逻辑、状态机、授权、数据 schema 或配置语义变更，当前可按 R1 四项条件评估。未运行单元测试、项目测试、项目 self-test、全新宿主安装、Pi GUI 或真实 Agent 行为回放，不声称已有会话缓存自动刷新。

## Task Summary

**Task 共享运行层**：[task-core-lib](../../../skills/meta/task-core-lib/) 承接原 csl-tasks 目录，内部 shared 层次和 15 个文件字节保持一致。

**Pi 任务适配**：[pi](../../../pi/) 更新任务面板与设置适配的共享库路径，保留原面板 key、缓存处理和行为代码。

**Task 与共享技能消费者**：[meta](../../../skills/meta/) 中 Task 操作技能、Hook、SOP、归档和迁移说明仅同步目录引用，不调整其执行语义。

**项目评测入口**：[evals](../../../evals/) 更新评测脚本和项目 Skill 的协议路径，保留现有发现链接与夹具。

**现有校验引用**：[tests](../../../tests/) 更新模块、CLI、协议目录及正则路径；测试文件名、检查内容和断言语义保留，未执行测试主体。

**当前架构说明**：[PRINCIPLE.md](../../../PRINCIPLE.md) 与[使用指南](../../../docs/guide.md) 同步共享运行层名称和路径，历史分析正文保留。

## Self Assessment

| Dimension | Grade | Basis and evidence | Limitations |
| --- | --- | --- | --- |
| 简洁性 | S | 仅移动最外层目录并应用四类精确路径/名称替换，15 内部文件内容一致，无兼容别名或额外抽象。见 rename-manifest.json。 | 无已知实质缺口。 |
| 稳定性 | A | 7 库加载、10 导入解析、21 文件语法、CLI/Hook、14 链接、打包及十包质量检查通过；逐文件比较证明无逻辑或配置变更。 | 未运行测试、Pi GUI 或宿主刷新；不保证已加载的旧会话自动刷新源码路径。 |
| 完整性 | S | 新目录与 27 个消费者更新完成，旧目录不存在；保留 CLI/面板标识、数据格式、历史材料及其他当前改动。 | 八个受影响 Skill 包保留既有体积警告；本次不优化正文或扩大命名范围。 |

## Target
- [x] T1: skills/meta/csl-tasks 改名为 skills/meta/task-core-lib，内部目录和文件内容职责保持原状。
- [x] T2: 活动代码、技能说明、脚本路径及相关校验使用新目录，实际读取与模块解析正常。
- [x] T3: 任务数据格式、CLI 命令与面板标识保持原状，历史记录、旧审查证据及无关未提交改动不被批量改写。

## Result

- T1: 已移动到 skills/meta/task-core-lib；原 shared 层次及 15 文件逐字节一致，旧根不存在，打包包含新目录 15 文件且旧目录 0 文件。
- T2: 27 个活动消费者仅应用获准路径替换；7 个库加载、10 条导入解析、14 个 Markdown 链接、新 CLI/Hook、语法及项目评测结构验证均通过。
- T3: 内部核心未改字节，CLI 文件名/命令与 Pi 面板 key 保留；历史分析、旧任务及证据未批量改写，其他消费者内容与实际基线精确一致，无任务数据格式或配置语义变更。
- Review gate: Skipped — See Review Assessment for the recorded exemption
## Review Assessment

- Schema: task-review-assessment/v1
- Level: R1
- State: Current
- Reason: 本次仅为获准的外层目录改名与精确路径引用同步。15 内部文件字节不变，27 消费者与机械替换基线一致，未触及授权、状态机、数据格式或配置语义；四项 R1 条件均有当前检查支持。
- Snapshot: snapshot:.csl-agent-kit/tasks/artifacts/rename-task-core-lib/evidence/a5f3c6aef203a0a098012b135ba9a463b623ae982c686e4d5cecc7c03d140f48.json#a5f3c6aef203a0a098012b135ba9a463b623ae982c686e4d5cecc7c03d140f48
- Evidence: 当前快照与 rename-manifest.json 绑定。skill-quality.json、module-check.json、reference-check.json、package-dry-run.json 和 contract-output.md 记录本次获准验证；最终内容比较、当前快照核验与 workspace validate 通过。
- Result clarity: 目标明确且已获 yes 接受；实际 15 文件目录移动与 27 消费者更新符合原范围，最终内容比较及当前 61 文件快照核验通过。
- Bounded impact: 内部 15 文件字节不变，消费者均与基线的四类精确路径替换一致；直接导入、动态模块名、path.join、正则路径、发现与分发入口已覆盖，无逻辑或 schema 修改。
- Low risk: 本地可逆目录改名与文字引用更新，不改数据格式、授权、安全边界、CLI 命令或面板标识；无发布、迁移和删除任务数据，影响由模块解析及实际只读入口验证约束。
- Sufficient verification: 新路径下 7 库加载、10 导入解析、21 文件语法、CLI/Hook、14 链接、10 包质量、评测夹具结构、npm 打包及最终快照均通过；仅既有体积警告。未运行测试、Pi GUI 或宿主缓存刷新；对本次纯路径变更已有充分获准证据。
- Task fingerprint: 4808a9eaf9feee87eb5599388d1edbaccd86c4a04787a40123bdc843a928af49

## Verification

- Passed: Passed：最终 42 份内容哈希与移动清单一致，61 文件当前快照核验通过，旧目录不存在，workspace validate valid；原内部文件与稳定标识保持，全部完成条件满足，测试/GUI/缓存刷新限制已记录。
```

## 范围

```
将共享运行层目录 skills/meta/csl-tasks 改为 skills/meta/task-core-lib；保留内部 shared/lib、shared/scripts、shared/protocols 层次和文件内容。同步活动消费者的目录路径与当前文档名称，不更改 CLI 文件名/命令、Pi 面板标识、配置语义或任务数据格式。不批量改写历史分析、已完成任务、旧审查证据或无关工作区改动；本任务不运行单元/项目测试或模型行为回放。
```

## 目标

```
[
  {
    "id": "t1",
    "description": "skills/meta/csl-tasks 改名为 skills/meta/task-core-lib，内部目录和文件内容职责保持原状。"
  },
  {
    "id": "t2",
    "description": "活动代码、技能说明、脚本路径及相关校验使用新目录，实际读取与模块解析正常。"
  },
  {
    "id": "t3",
    "description": "任务数据格式、CLI 命令与面板标识保持原状，历史记录、旧审查证据及无关未提交改动不被批量改写。"
  }
]
```
