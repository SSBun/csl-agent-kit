# 三项工作，哪一项在等你？

你昨天决定保留 JSON 接口。今天重新打开项目，CSV 导出还在等字段顺序，另一个拼写修复可以继续。试着不翻聊天记录，找出需要你决定的事。

这是源码版的演示数据。下面的命令只在新建的临时目录中写入三条任务记录，不调用模型，不生成产品代码。阻塞原因和依赖由示例明确写入，任务引用本身不会自动阻止执行。每次运行都会创建独立目录。

## 准备

从已安装依赖的源码仓库根目录运行。使用 Node.js 22.19+ 和 Bash。若要在 Pi 中浏览，先按[候选版指南](release-candidate.md)安装本地扩展。只用 CLI 可跳过 Pi 设置。

```bash
(
  set -eu
  cli="$PWD/bin/csl-agent-kit.js"
  demo=$(mktemp -d "${TMPDIR:-/tmp}/csl-three.XXXXXXXX")
  export CSL_MEMORY_ENABLED=0
  printf 'Demo project: %s\n' "$demo"
  task_demo() { node "$cli" tasks --workspace "$demo" "$@"; }
  task_demo init >/dev/null
  task_demo create task api-fields - <<'JSON' >/dev/null
{"title":"API field order","scope":"Demo: agree on the export contract","targets":[{"id":"fields","description":"Choose the field order without changing JSON"}],"steps":[],"atomicReason":"Choose one field order"}
JSON
  task_demo start task api-fields - <<<'{"expected":1}' >/dev/null
  task_demo note task api-fields - <<'JSON' >/dev/null
{"expected":2,"kind":"decision","id":"keep-json","text":"Keep JSON unchanged.","reason":"Existing clients consume JSON.","source":"Demo brief"}
JSON
  task_demo block task api-fields - <<<'{"expected":3,"reason":"Choose CSV order: id,name or name,id?"}' >/dev/null
  task_demo create task csv-export - <<'JSON' >/dev/null
{"title":"CSV export","scope":"Demo: export rows after agreeing on fields","references":[{"kind":"task","id":"api-fields"}],"targets":[{"id":"csv","description":"Preserve commas, quotes and newlines inside fields"}],"steps":[{"id":"export","description":"Export rows","tracking":{"mode":"count","unit":"rows"}}]}
JSON
  task_demo start task csv-export - <<<'{"expected":1}' >/dev/null
  task_demo block task csv-export - <<<'{"expected":2,"reason":"Waiting for api-fields to confirm column order."}' >/dev/null
  task_demo create task fix-label - <<'JSON' >/dev/null
{"title":"Fix a typo in the help label","scope":"Demo: independent copy edit","targets":[{"id":"label","description":"Correct the label"}],"steps":[{"id":"locate","description":"Find the label","tracking":{"mode":"none"}},{"id":"correct","description":"Correct the typo","tracking":{"mode":"none"}}]}
JSON
  task_demo start task fix-label - <<<'{"expected":1}' >/dev/null
  task_demo node task fix-label - <<<'{"expected":2,"nodeId":"locate","status":"in_progress"}' >/dev/null
  task_demo list task
)
```

## 关闭会话后，从项目找回工作

记下输出的 `Demo project` 路径。在新的终端中进入同一个目录，运行 `CSL_MEMORY_ENABLED=0 pi`，打开 `/tasks`。这一步只需浏览记录，无需向模型发送消息。

以下是 Pi 1.10.0 SDK 加载本地候选包后，调用 `/tasks` 面板渲染器得到的内容节选。使用模拟终端，省略颜色、空行和边框，缩短列间距。列表只显示状态，打开任务详情才能判断该找谁做决定。

```text
[Workspace]  Proposals  Artifacts  Memory  SOPs      1/3
› Fix a typo in the help label           ⠋ in progress
  CSV export                                  blocked
  API field order                             blocked
```

| 找到的任务 | 要核对的信息 | 你的下一步 |
| --- | --- | --- |
| `api-fields` | 阻塞原因给出两种列顺序。历史决定要求保留 JSON，因为已有客户端依赖它 | 选择列顺序 |
| `csv-export` | 等待 `api-fields`，验收目标包括字段内的逗号、引号和换行 | 等接口决定明确后再继续 |
| `fix-label` | 正在查找文案，修改步骤尚未开始 | 可以独立推进 |

也可以在新的 Bash 终端回到源码仓库根目录，用以下命令读回原始记录。将第一行的值替换成前面输出的完整目录路径。

```bash
demo='/path/to/csl-three.XXXXXXXX'
for id in api-fields csv-export fix-label; do
  node bin/csl-agent-kit.js tasks --workspace "$demo" record task "$id"
done
```

找到记录不代表进程仍在运行。示例没有后台 Agent，也没有完成 CSV 实现或验收。体验结束后，只需清理这次生成的临时目录，保留自己的项目数据。
