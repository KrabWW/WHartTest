# ADR-0003：MCP 作为工具暴露协议

Status: Accepted  
Date: 2026-07-01

## 背景

WHartTest 需要把项目、接口、用例、执行、报告等能力暴露给外部 Agent、IDE 或自动化工具。现有仓库已经包含 `WHartTest_MCP` 和 `mcp_tools` 能力。

## 决策

MCP 作为 WHartTest 对外暴露工具能力的协议。业务流程、权限和审计仍由 WHartTest 后端控制。

V1.0 外部 MCP 默认只读。执行/写入工具必须先定义用户身份、确认令牌、环境白名单和审计落点；未满足前不进入 V1.0。V1 Backlog 中不得出现执行/写入 MCP 工具进入 V1=是。

## 原因

- MCP 适合为 Agent 暴露结构化工具。
- WHartTest 已有 Python MCP 服务基础。
- MCP 可以让 Codex、Claude、OpenHands 或其他 Agent 以统一方式访问测试能力。
- 把 MCP 定义为工具层，可以避免它侵入核心业务模型。
- 执行/写入测试资产的风险高于普通查询，不能默认开放给外部 Agent。

## 影响

- 新工具必须定义输入、输出、权限级别和日志要求。
- MCP 服务不得直接绕过 Django 业务权限。
- V1.0 可选只读工具只能查询当前凭证可访问项目、接口、用例、任务套件和报告。
- `run_api_interface`、`create_api_testcase`、`add_case_to_plan`、`run_test_plan` 等写入和执行类工具进入 V1.1/V2 前，必须能追溯用户、项目、确认动作、环境和操作来源。
- V1.0 先记录基础 AI/MCP 工具调用日志；最小字段统一为 `task_id`、`user_id`、`project_id`、`source`、`tool_name`、`tool_level`、`input_summary`、`output_summary`、`wrote_data`、`target_object`、`confirmed_by_user`、`started_at`、`ended_at`、`status`、`error_message`；如需结构化查询，再评估轻量 `AIToolAudit`。

## 风险

- 工具权限过大可能导致误写、误执行或数据泄露。
- 外部 Agent 可能错误理解工具语义。
- MCP 工具版本变化会影响下游 Agent。
- 仅复用 `AgentTask` 可能无法满足结构化审计查询。

## 替代方案

1. 只提供 REST API：通用性强，但 Agent 发现和调用体验弱。
2. 自定义插件协议：可控但生态差。
3. MCP + REST 共存：MCP 面向 Agent，REST 面向前端和系统集成。

## 后续观察点

- 只读工具调用量和失败率。
- 写入/执行类工具是否具备确认令牌、环境白名单和审计落点。
- 工具 schema 是否足够稳定。
- 是否需要工具版本管理。
- 是否需要新增 `AIToolAudit`。

## 后续开发时如何使用本文件

新增 MCP 工具前必须先写清工具级别：只读、建议、写入、执行或管理。只读工具可作为 V1.0 可选；建议、写入、执行和管理工具不得以“已有接口可调用”为理由进入 V1.0。缺少用户身份、确认令牌、环境白名单或审计落点的执行/写入工具，应直接退回。V1 Backlog 不得把任何执行/写入 MCP 工具标为进入 V1。

## 不做什么

不把 MCP 当成权限绕过入口，不暴露系统命令类危险工具，不在 V1.0 开放管理级、执行级或写入级工具给普通 Agent。
