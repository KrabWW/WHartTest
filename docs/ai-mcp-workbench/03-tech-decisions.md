# 技术决策

## V1.0 技术硬约束

| 约束 | 说明 |
|---|---|
| 候选技术不能扩大 V1.0 Must 范围 | Playwright、Keploy、Airtest、OpenHands、MCP 写入/执行都不能因为“可接入”而进入 V1.0 Must。 |
| 后端不新增通用 `TestPlan` | V1.0 用户可见“测试计划”映射现有 `ApiTestTaskSuite`/`ApiTestTaskExecution`。 |
| MCP 外部默认只读 | 执行/写入工具未定义用户身份、确认令牌、环境白名单和审计落点前，不进入 V1.0。 |
| 审计先轻后重 | V1.0 先记录基础 AI/MCP 工具调用日志；如需结构化查询，再评估轻量 `AIToolAudit`。 |
| UI 改造只服务 API 闭环 | 不以 UI 重构名义引入完整计划编辑器、拖拽排序或 UI 自动化编辑器。 |

## 已确定技术栈

| 层级 | 技术 | 当前判断 |
|---|---|---|
| 后端 | Python / Django 5.2 / DRF | 继续作为核心业务后端。 |
| 前端 | Vue 3 / Vite / TypeScript / Arco Design | 继续作为主前端技术栈。 |
| AI 编排 | LangGraph / LangChain | V1.0 用于断言建议、失败分析、人工确认和基础任务状态。 |
| 工具协议 | MCP | V1.0 对外默认只读，作为 Agent 工具协议，不是业务编排引擎。 |
| 异步执行 | Celery / Redis / django-celery-beat | 继续承载现有 API 任务执行和定时任务。 |
| 数据库 | PostgreSQL，开发可用 SQLite | 沿用现有配置，V1.0 不调整数据库路线。 |
| UI 自动化 | 现有 UI 自动化执行器 | V1.0 只入口/预览，V2 再深化。 |
| 开发侧 Agent | OpenHands / Codex | 作为开发工具，不作为 V1.0 产品运行时。 |

## 候选技术栈

| 技术 | 候选用途 | 进入条件 |
|---|---|---|
| Playwright | UI 自动化执行、Trace、截图、视频。 | UI 工作台进入 V2 主线后再接入。 |
| Keploy | API 流量录制回放、测试资产生成。 | API 工作台稳定后，作为独立能力评估。 |
| Airtest | 跨端 UI 自动化、图像识别。 | 出现移动端或桌面端 UI 自动化需求后再进入。 |
| Hoppscotch 代码 | UI 交互参考、局部设计参考。 | 只参考交互和结构，不 fork 为产品底座。 |
| OpenHands Agent Server / Agent Canvas | 代码型 Agent、Issue 到 PR 自动化。 | 需要 AI 修改测试脚本或平台代码时再接入。 |
| `AIToolAudit` | 结构化 AI/MCP 审计查询。 | 基础日志无法满足查询、过滤、追责需求时再新增。 |

## 暂不采用的技术

| 技术/方案 | 暂不采用原因 |
|---|---|
| Fork Hoppscotch 作为主项目 | 技术栈与 WHartTest 不一致，会削弱现有 Django/MCP/LangGraph 能力。 |
| 用 OpenHands 替代 LangGraph | OpenHands 面向代码 Agent，LangGraph 更适合产品内业务工作流。 |
| 重写后端为 Node/NestJS | 只是为了贴近 Hoppscotch，收益不足。 |
| 自研完整浏览器自动化引擎 | Playwright 已成熟，但不属于 V1.0 主线。 |
| V1.0 引入复杂微服务拆分 | 当前主要矛盾是工作流和体验，不是服务边界不足。 |

## 每个技术选择的原因

### WHartTest 作为核心底座

现有仓库已包含 `api_interfaces`、`api_testcases`、`api_testtasks`、`ui_automation`、`task_center`、`langgraph_integration`、`mcp_tools`、`orchestrator_integration`。V1.0 要复用这些能力，避免为了命名统一重构模型。

### Django / DRF

适合承载项目、环境、接口、用例、执行、报告、权限和基础日志。当前项目已使用 DRF、JWT、API Key、OpenAPI Schema 和统一响应渲染，V1.0 应复用。

### Vue 3 / Arco Design

当前前端已使用 Vue 3、Vite、TypeScript、Arco Design、Monaco。V1.0 的 UI 改造应围绕 API 工作台单页布局，不更换前端框架。

### LangGraph / LangChain

用于可控 AI 工作流，例如断言建议、失败分析、人工确认节点和工具调用状态。AI 用例草稿、变量提取器建议放到 V1.1。

### MCP

用于把 WHartTest 能力暴露给外部 Agent 或 IDE 工具。V1.0 只读优先；执行/写入工具必须等权限、确认、环境和审计边界明确后进入。

### OpenHands

适合作为开发侧代码 Agent，用于改代码、拆 Issue、生成 PR、修复测试脚本。V1.0 不把它放进用户产品运行时。

## 风险和替代方案

| 风险 | 影响 | 替代/缓解 |
|---|---|---|
| 现有 API 测试模型不能完全支持工作台交互 | 需要新增字段或适配层 | 先做适配层，避免直接大改模型。 |
| AI 生成结果不可控 | 误写断言或误导失败分析 | 写操作必须用户确认，失败分析标记为建议。 |
| UI 改造范围失控 | V1.0 延期 | 只做 API 工作台核心路径，不重构所有模块。 |
| MCP 工具权限过大 | 数据泄露或误操作 | V1.0 外部默认只读；执行/写入放 V1.1/V2。 |
| 审计模型假设错误 | 后续无法查询和追责 | 先落基础日志，再以 `AIToolAudit` 作为候选决策。 |
| Playwright/Keploy/Airtest 集成过早 | 分散主线 | 放入 V2/V3，V1.0 只保留扩展点。 |

## ADR 列表

| ADR | 主题 |
|---|---|
| ADR-0001 | 以 WHartTest 为核心底座，而不是 fork Hoppscotch。 |
| ADR-0002 | OpenHands 作为开发侧 Agent，不作为 V1 产品核心运行时。 |
| ADR-0003 | MCP 作为工具暴露协议。 |
| ADR-0004 | Vue 工作台参考 Hoppscotch 交互。 |

## 不做什么

- 不因为某个开源项目 UI 好看就迁移整个技术栈。
- 不把所有 AI 能力都塞进一个聊天入口。
- 不把 MCP 当成权限绕过通道。
- 不在没有闭环验证前拆服务、拆库或换框架。
- 不让候选技术改变 V1.0 Must 范围。

## 后续开发时如何使用本文件

任何新技术进入项目前，先在本文件补充“用途、进入条件、风险、替代方案”。如果某项技术改变已确定栈或 V1.0 Must 范围，必须新增或修订 ADR；否则不得作为 V1.0 必须任务进入排期。
