# C 组 Backlog

> Backlog 优先围绕 API 测试工作台第一条闭环。优先级含义：P0 必须进入当前 V1 闭环；P1 是 V1 辅助项或 V1.1 候选，是否进入以“进入 V1”列为准；P2 进入后续迭代；P3 明确不进入 V1。

## Backlog 列表

| ID | 任务 | 所属模块 | 优先级 | 复杂度 | 依赖 | 所属里程碑 | 进入 V1 | 验收标准摘要 |
|---|---|---|---|---|---|---|---|---|
| C-BL-001 | API 工作台入口与布局 | 前端工作台 | P0 | M | 现有 Vue/Arco 路由与页面框架 | M1 | 是 | 页面包含顶部项目/环境、左侧资源树、中间编辑器、底部结果面板、右侧 AI 助手区域。 |
| C-BL-002 | 项目与环境选择 | 前端工作台 / 项目环境 | P0 | S | `projects`、`api_environments` | M1 | 是 | 用户可切换项目和环境；运行请求时使用当前环境；切换后资源树刷新。 |
| C-BL-003 | API 模块与接口资源树 | 前端工作台 / API 资产 | P0 | M | `api_modules`、`api_interfaces` | M1 | 是 | 左侧展示模块和接口；支持按名称搜索；打开接口后编辑器加载请求定义。 |
| C-BL-004 | 未保存变更提示 | 前端工作台 | P1 | S | C-BL-003 | M1 | 是 | 切换接口或项目时，如当前请求有未保存修改，页面提示保存、放弃或取消切换。 |
| C-BL-005 | API 请求编辑器 | API 工作台 | P0 | M | C-BL-001、C-BL-002 | M2 | 是 | 支持方法、URL、Headers、Params、Body、Auth 或等价配置；编辑内容可形成运行请求。 |
| C-BL-006 | 环境变量注入与预览 | API 工作台 / 环境 | P1 | M | C-BL-002、C-BL-005 | M2 | 是 | 请求运行前能使用选中环境的 base_url、变量和公共 headers；变量缺失时提示明确。 |
| C-BL-007 | 运行单个 API 接口 | API 执行 | P0 | M | 现有接口运行能力、C-BL-005 | M2 | 是 | 用户点击运行后得到状态码、耗时、响应头、响应体、错误信息；运行记录包含项目、环境、操作者。 |
| C-BL-008 | 响应与断言结果面板 | API 工作台 / 报告 | P0 | M | C-BL-007 | M2 | 是 | 同屏展示最近一次响应、请求快照、断言结果、已有提取变量和错误日志摘要。 |
| C-BL-009 | AI 断言建议 | AI 助手 | P0 | M | C-BL-007、`langgraph_integration` | M3 | 是 | AI 基于响应输出断言列表；每条包含 `field_path`、`operator`、`expected_value`、`value_type`、`reason`；脱敏后调用；未经确认不写入。 |
| C-BL-010 | 变量提取器建议 | AI 助手 / 用例设计 | P2 | M | C-BL-007、C-BL-009 | V1.1 | 否 | V1.1 再评估 AI 基于响应建议变量提取器；V1 仅允许保存已有 `extract` 配置，不做 AI 生成/建议/写入。 |
| C-BL-011 | 保存为 API 测试用例 | API 用例 | P0 | M | C-BL-005、C-BL-009、`api_testcases` | M3 | 是 | 用户确认名称、分组、优先级后，保存 `ApiTestCase` 和步骤；请求、断言、已有 `extract` 配置（如有）被写入。 |
| C-BL-012 | 保存后资源树刷新与打开用例 | API 用例 / 前端工作台 | P1 | S | C-BL-003、C-BL-011 | M3 | 是 | 新用例出现在资源树；点击后能查看用例步骤、请求和断言。 |
| C-BL-013 | 测试计划适配视图 | 测试计划 | P0 | M | `api_testtasks`、术语表中 TestPlan 映射 | M4 | 是 | 前端以“测试计划”展示现有 `ApiTestTaskSuite`，不新增通用 `TestPlan` 模型或完整计划编辑器。 |
| C-BL-014 | 将 API 用例加入计划 | 测试计划 | P0 | M | C-BL-011、C-BL-013 | M4 | 是 | 用户选择现有 `ApiTestTaskSuite`；无现有套件时只创建最小 `ApiTestTaskSuite`（名称、项目、默认 `fail_fast=false`）；加入后可看到用例数量。 |
| C-BL-015 | 计划运行确认 | 测试计划 / 执行 | P0 | S | C-BL-014、C-BL-002 | M4 | 是 | 执行前展示项目、环境、用例数量和影响范围；不提供失败策略编辑；用户确认后才能触发。 |
| C-BL-016 | 执行 API 测试计划 | 执行中心 | P0 | M | C-BL-015、Celery/task_center | M4 | 是 | 能触发 `ApiTestTaskSuite` 执行；状态进入 pending/running/completed/failed；执行记录包含操作者和时间。 |
| C-BL-017 | 报告摘要与详情 | 报告 | P0 | M | C-BL-016 | M5 | 是 | 展示通过、失败、错误、耗时；失败步骤可查看请求、响应、断言结果。 |
| C-BL-018 | 执行日志查看 | 报告 / 执行中心 | P1 | S | C-BL-016、C-BL-017 | M5 | 是 | 日志关联执行 ID；至少包含开始、结束、请求、响应、断言错误摘要。 |
| C-BL-019 | AI 失败分析 | AI 助手 / 报告 | P0 | M | C-BL-017、C-BL-018、`langgraph_integration` | M5 | 是 | AI 输出 `reason_category`、`evidence`、`suggested_next_step`、`confidence`、`summary`；原因分类使用固定枚举；标记为建议；不修改真实执行结果。 |
| C-BL-020 | AI/MCP 审计日志最小闭环 | AI/MCP 审计 | P0 | M | `orchestrator_integration`、C-BL-009、C-BL-019 | M0-M5 | 是 | 记录 `task_id`、`user_id`、`project_id`、`source`、`tool_name`、`tool_level`、`input_summary`、`output_summary`、`wrote_data`、`target_object`、`confirmed_by_user`、`started_at`、`ended_at`、`status`、`error_message`。 |
| C-BL-021 | 模型与 API Key 配置校验 | 系统配置 | P1 | S | 现有配置能力 | M0 | 是 | AI 不可用时给出明确配置错误；API Key 不明文长期展示；配置变更记录操作者。 |
| C-BL-022 | MCP 只读工具最小集 | MCP 工具 | P1 | M | `WHartTest_MCP`、`mcp_tools` | M0 | 是（可选只读） | `list_projects`、`list_environments`、`list_api_modules`、`get_api_interface` 返回当前凭证可访问数据并记录调用；V1 主闭环不依赖外部 MCP。 |
| C-BL-023 | MCP 执行工具（V1.1+） | MCP 工具 | P2 | M | C-BL-007、C-BL-016、C-BL-020 | V1.1/V2 | 否 | `run_api_interface`、`run_test_plan` 等执行工具不进入 V1；进入前必须具备用户身份、确认令牌、环境白名单、执行记录和审计落点。 |
| C-BL-024 | MCP 写入工具（V1.1+） | MCP 工具 | P2 | M | C-BL-011、C-BL-014、C-BL-020 | V1.1 | 否 | `create_api_testcase`、`add_case_to_plan` 等写入工具不进入 V1；进入前必须具备用户确认链路、项目权限和写入对象审计。 |
| C-BL-025 | 请求历史 | API 工作台 | P2 | S | C-BL-007 | V1.1 | 否 | 可查看最近请求并恢复到编辑器；不影响核心闭环时再做。 |
| C-BL-026 | OpenAPI/Postman 导入 | API 资产 | P2 | L | API 工作台稳定 | V1.1 | 否 | 可导入接口集合并进入资源树；V1 不作为闭环前置。 |
| C-BL-027 | UI 自动化只读预览 | UI 自动化 | P3 | M | 阶段 1 API 闭环稳定 | V2 | 否 | 可查看 UI 页面、元素、执行记录；不要求编辑器和完整执行闭环。 |
| C-BL-028 | API/UI 统一测试计划 | 统一执行中心 | P3 | L | 阶段 2 UI 工作台 | V2 | 否 | 一个计划可包含 API/UI 用例并聚合报告；不进入 V1。 |
| C-BL-029 | Playwright Trace 深度查看 | Playwright 接入 | P3 | L | UI 工作台和执行产物稳定 | V2 | 否 | 可查看 Trace、截图、视频；不进入 API 工作台 V1。 |
| C-BL-030 | Keploy 录制回放 | Keploy 接入 | P3 | L | API 工作台稳定后独立评估 | V2 | 否 | 完成代理、录制、回放、脱敏方案后再进入迭代；不进入 V1。 |
| C-BL-031 | Airtest 跨端执行 | Airtest 接入 | P3 | L | 明确移动端/桌面端需求 | V2 | 否 | 有设备管理和图像识别稳定性方案后再做；不进入 V1。 |
| C-BL-032 | OpenHands 代码型 Agent 集成 | OpenHands | P3 | L | 代码型测试脚本生成/修复场景明确 | V2 | 否 | 可辅助修改测试脚本或创建 PR；不作为 V1 产品运行时。 |

## V1 必须保持的取舍

- 优先完成 C-BL-001 到 C-BL-020，形成 API 测试闭环。
- C-BL-021 到 C-BL-022 是 V1 辅助项，只能在不影响 P0 闭环时推进；其中 MCP 只读工具为可选辅助，V1 主闭环不依赖外部 MCP。
- C-BL-023 到 C-BL-024 以及后续任务默认不进入 V1；如果要提前，必须先更新 V1 范围和当前 Sprint 文档。
- 任何需要新增大量模型、执行器、权限体系或外部基础设施的任务，默认不进入 V1。

## 明确不做

- 不为了统一术语而新建完整 `TestPlan` 通用模型。
- 不做完整计划编辑器、拖拽排序、顺序调整或失败策略编辑。
- 不做 AI 变量提取器生成/建议/写入；只允许保存当前接口/用例中已有 `extract` 配置。
- 不把 UI 自动化、Playwright、Keploy、Airtest、OpenHands 同时拉进当前 Sprint。
- 不做全仓库格式化、无关页面重构或后台菜单大调整。
- 不允许 AI/MCP 写入或执行绕过用户确认与审计。
- V1 Backlog 不得出现执行/写入 MCP 工具进入 V1=是；`run_api_interface`、`create_api_testcase`、`add_case_to_plan`、`run_test_plan` 必须保持 V1=否，直到进入 V1.1/V2 评审。
