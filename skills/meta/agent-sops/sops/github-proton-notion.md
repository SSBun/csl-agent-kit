---
name: github-proton-notion
description: Manage Proton Mail and GitHub account records in Notion.
when_to_use: Use when locating, recording or updating Proton Mail addresses or GitHub account status in Notion.
category: accounts-services
version: 1.0
update_date: 2026-12-17
aliases:
  - GitHub 账号管理
  - Proton 邮箱登记
do_not_use_when:
  - Registering accounts or managing credentials.
---

# SOP: 在 Notion 管理 Proton 邮箱和 GitHub 账号

## 1. 目的

在同一条记录中跟踪邮箱和对应的 GitHub 账号，分别核实两者的进度。

## 2. 范围

适用于查询、登记和更新。只查询时不写入。登记授权不包含注册、修改库结构或共享权限。

## 3. 使用方法

优先使用用户本次指定的库，否则读取本机 `~/.csl-agent-kit/github-account-notion.url` 中的 Notion 链接。用 Notion 连接核对「GitHub 账号管理」、视图对应的数据源和字段。仅查询需要的列，避开密码和令牌列。

## 4. 操作规则

1. 用去掉首尾空格的完整注册邮箱忽略大小写查重。用已确认的 GitHub 用户名交叉核对。候选名不能单独确定身份。
2. 有写入授权时，零匹配才新建，唯一匹配则仅更新有依据的字段。账号编号沿用库中格式。保留已有备注和更晚的注册进度。
3. 用户确认开通邮箱后勾选「邮箱已创建」。仅有资料时使用「资料草稿」或「资料就绪」。在备注中标明候选用户名。确认 GitHub 注册成功后才填写实际用户名并设为「已注册」。仅在确认 GitHub 邮箱验证完成后勾选「邮箱已验证」。注册日期和地区未知时留空。
4. 不写入密码、令牌原文、验证码或恢复码。写后按邮箱回查，核对页面 ID、状态和本次变动，返回记录链接。

## 5. 冲突和异常

链接缺失、无权访问或字段不符时停止写入，说明需补充的链接、权限或字段。多条匹配、身份冲突或地址有歧义时请用户指定记录。写入超时后先回查，结果不明时不重复创建。

## 6. 完成条件

- [ ] 已确认目标库和记录，未泄露凭据。
- [ ] 已分别说明邮箱与 GitHub 的已知进度及待确认项。
- [ ] 如有写入，已回查唯一记录并提供链接。
