---
legacy: true
task_id: legacy-undated-029
reason: historical
source_sha256: 7e27163caa4c77abbae285f7cf4cbe9e8ca362486907f98bb0158df58b5fc165
---

# 调研 Swift 小型代码风格坏味道

**归档原因**　历史导入记录　·　**原状态**　未标注　·　2026-12-15T14:40:01.035Z

[原始记录](../tasks/tasks/legacy-undated-029/task.v2.archive.json)

## 历史正文

[原始文档](../tasks/tasks/legacy-undated-029/original.md)

```
# 调研 Swift 小型代码风格坏味道

## 计划

- [x] 搜索 Swift、Apple 和公开团队的一手规范，收集小型代码风格坏味道。
- [x] 区分可作为跨项目默认规则的建议与团队偏好。
- [x] 输出有来源的建议，不修改现有规则文件。

## 复核

- 基于 Swift.org、Apple、swift-format 与 Google 的公开 Swift 规范，整理了十项高收益小型坏味道及其边界；本轮未修改现有 Swift 规则文件。
- 安全性与局部可读性规则可作为跨项目默认建议；行宽、self、导入顺序、尾随闭包和访问控制写法应保留为团队偏好。

---
```

## 计划

```
[
  {
    "id": "s1",
    "description": "搜索 Swift、Apple 和公开团队的一手规范，收集小型代码风格坏味道。"
  },
  {
    "id": "s2",
    "description": "区分可作为跨项目默认规则的建议与团队偏好。"
  },
  {
    "id": "s3",
    "description": "输出有来源的建议，不修改现有规则文件。"
  }
]
```
