# 第 23 轮 · Qwen3-Embedding-0.6B 本地推理对照

## 离线复核

在仓库根目录运行，无需模型。第一条按保存的余弦、排名、原三轮与补测计时核对 [初次与补测汇总](runtime-score.json)。第二条用逐次时间、每题前 15 位与金标复算[严格串行成绩](runtime-serial-score.json)。

```sh
python3 evals/memory/runtime-audit.py check
python3 evals/memory/runtime-serial-score.py | cmp - evals/memory/runtime-serial-score.json
```

[原设计](runtime-design.json)、[标签](runtime-cases.json)、[固定 token](runtime-plan.json)、[原锁](runtime-lock.json)、[补测锁](runtime-padding-lock.json)、[串行锁](runtime-serial-lock.json)分别保留。初次采集三次 MLX 失败都见[失败摘要及已完成计时](runtime-failures.json)。原始成功计时见[首轮组](runtime-raw.jsonl)和[右填充组](runtime-right.jsonl)。[诊断](runtime-probe.jsonl)仅改变填充侧。首轮组与右填充组时间有交叠，不能用来做最终性能比较。质量诊断保留[逐向量余弦、排名及中间张量哈希](runtime-ranks.json)。[串行原始记录](runtime-serial.jsonl)包含所有 16 次进程的起止时间、批次、RSS 和排名。向量缓存是再生成的中间文件，不是离线复核输入。

## 重采集

在新的临时目录运行，勿覆盖归档。先设置 `ROOT` 为仓库绝对路径。下载模型需网络和约数 GB 可用空间。使用 Node 22.22.3 与 Python 3.12.3。Mac 需要 Metal 和 MPS。下列命令将固定的脚本、方案、已分词的样本和哈希复制到临时输出目录。无需重新生成锁。`hf` 指向原始 [Qwen 权重和分词器](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B)，`model.gguf` 是[官方 Q8_0](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B-GGUF)，`ort/onnx/model_int8.onnx` 是[社区 INT8](https://huggingface.co/onnx-community/Qwen3-Embedding-0.6B-ONNX)。按设计中的 revision 下载，采集前校验权重。开发阶段使用 `@huggingface/transformers` 安装得到的 `onnxruntime-node`，实际运行直接调用后者。无需安装 Transformers.js。传递依赖版本、OS 缓存、硬件负载及编译缓存会影响计时。

```sh
mkdir work
cp "$ROOT"/evals/memory/runtime-*.py "$ROOT"/evals/memory/runtime-{cases.js,node.mjs,design.json,plan.json,cases.json,lock.json,padding-lock.json,serial-lock.json} work/
npm install --no-audit --no-fund node-llama-cpp@3.22.4 onnxruntime-node@1.21.0
uv venv --python 3.12 env
uv pip install --python env/bin/python mlx==0.32.5 mlx-metal==0.32.5 mlx-embeddings==0.1.0 transformers==5.27.1 numpy==2.5.5
uv venv --python 3.12 baseline
uv pip install --python baseline/bin/python torch==2.9.1 transformers==4.57.3
export TORCH="$PWD/baseline/bin/python"
env/bin/python work/runtime-bench.py collect
env/bin/python work/runtime-padding.py probe
env/bin/python work/runtime-padding.py collect
env/bin/python work/runtime-serial.py collect
python3 work/runtime-serial-score.py
```

保留每个进程的日志并先核对 `collect` 退出码和结果行数。原始左填充若全部成功，直接运行 `env/bin/python work/runtime-bench.py score`。只有原始 MLX 三次均失败且其他三组均成功时，才适用本轮的拼接诊断 `env/bin/python work/runtime-padding.py score`。部分失败应分开报告，不能重复补测后择优。`runtime-serial.py` 使用右填充的 MLX 中间向量检查形状，按四种轮换顺序独立执行全部方案。`runtime-audit.py extract` 可导出本轮形式的余弦与排名。使用原始权重重新计算向量才能复核余弦本身。
