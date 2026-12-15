# Inplain for Orca

[English](README.md)

这个插件把 Inplain 变成 Orca 里的原生 artifact 层：agent 通过 MCP 创建、编辑 deck / doc / dashboard，结果则集中显示在 Orca 右侧栏里，可以直接打开或分享。

## 安装

需要 Orca 1.4.276+、Node.js 20+ 和 Inplain CLI：

```bash
npm i -g @inplain/cli
plain login
orca plugin install io-oi-ai/inplain-orca
```

从源码开发时运行：

```bash
cd /path/to/inplain-orca
orca plugin validate .
orca plugin dev load .
```

Orca 会打印这个 `trusted-worker` 插件的批准指纹。核对后，带上它提示的 `--approve` 参数再运行一次。

## 给 agent 接上 Inplain

打开 Orca 设置 → MCP servers，新增 command server：

- 名称：`inplain`
- Command：`plain`
- Arguments：`mcp`
- Share one process across agents：关闭

agent 随即获得 `generate_artifact`、`edit_artifact`、`export` 等 Inplain 工具。默认交付是可分享网页，Office 文件导出作为兼容兜底。

`generate_artifact` 默认会把新产物保存进当前 Inplain workspace，因此生成完成后会出现在本侧栏中。继续编辑时把返回的 document ID 传给 `edit_artifact`，即可回写同一份 artifact。

## 右侧栏能力

- 展示当前 Inplain 账户最近 50 个 artifact；
- 准确区分 CLI 未安装、未登录和登录过期，不再误显示为已连接；
- 在 Inplain 工作台打开指定 artifact；
- 一键创建并打开 snapshot 分享链接；
- 支持自定义 CLI 路径和自托管站点地址。

插件不保存 API key，登录态仍由 `plain login` 写入的 CLI 配置统一管理。
