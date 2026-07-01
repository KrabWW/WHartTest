# 业务术语表

## V1.0 实际模型映射

| 用户可见术语 | V1.0 后端映射 | 说明 |
|---|---|---|
| 项目 | `Project` | 测试资产和权限隔离单位。不要在文档中假设存在 `owner` 字段；项目成员关系看现有 `ProjectMember`。 |
| API 环境 | `ApiEnvironment`、`ApiEnvironmentVariable` | API 请求和 API 任务套件执行使用的环境。 |
| UI 环境 | `UiEnvironmentConfig` | UI 自动化环境配置，和 API 环境分开。 |
| API 接口 | `ApiInterface` | 可编辑、可运行的接口资产。 |
| API 测试用例 | `ApiTestCase`、`ApiTestCaseStep` | 文档统一使用 `ApiTestCaseStep`，不要再写 `ApiTestStep`。 |
| 测试计划 | `ApiTestTaskSuite` | V1.0 的用户可见名称；后端不新增通用 `TestPlan`。 |
| 测试计划执行 | `ApiTestTaskExecution` | V1.0 执行现有 API 任务套件。 |
| 执行记录 | 抽象术语，映射 `ApiTestTaskExecution`、`TaskExecution`、`UiExecutionRecord`、`UiBatchExecutionRecord` 等 | 文档中用来描述生命周期，不代表单一模型。 |
| 报告 | 抽象术语，映射 `ApiTestReport`、`ApiTestReportDetail`、任务执行结果详情等 | AI 分析不能覆盖真实报告。 |
| MCP 工具 | `MCPTool` 或协议工具定义 | 代码中存在 `MCPTool`；文档避免随意写成新的 `McpTool` 模型。 |
| AI/工具调用日志 | 现有任务/步骤/日志能力，必要时候选 `AIToolAudit` | V1.0 不假设 `AgentTask` 完全满足结构化审计。 |

## 术语定义

| 对象 | 英文名 | 中文定义 | 主要字段/内容 | 关系 | 常见误解 | V1.0 范围 |
|---|---|---|---|---|---|---|
| 项目 | Project | 测试资产和权限隔离的基本单位。 | id、name、description、created_at 等，以现有模型为准。 | 拥有环境、接口、用例、任务套件、报告。 | 不是简单标签；不要假设 `owner` 是项目主字段。 | 是 |
| API 环境 | ApiEnvironment | API 执行时使用的基础配置集合。 | project、name、base_url、variables、headers 等。 | 被接口运行和 API 任务套件执行引用。 | 不等同 UI 自动化环境。 | 是 |
| UI 环境 | UiEnvironmentConfig | UI 自动化执行时使用的浏览器、地址和运行配置。 | project、browser、base_url、is_default 等，以现有模型为准。 | 被 UI 自动化用例或批量执行引用。 | 不应和 `ApiEnvironment` 混用。 | 入口/预览 |
| API 接口 | ApiInterface | 一个可编辑、可运行、可保存为用例步骤的接口定义。 | name、type、method、url、headers、params、body、validators、extract、project、module。 | 可作为 `ApiTestCaseStep` 来源。 | 不是测试用例；接口是可复用请求资产。 | 是 |
| API 测试用例 | ApiTestCase | 一组按顺序执行的 API 测试步骤。 | name、description、priority、config、project、group、tags。 | 包含 `ApiTestCaseStep`，可进入 `ApiTestTaskSuite`。 | 不是单次运行记录。 | 是 |
| API 测试步骤 | ApiTestCaseStep | API 用例中的单个执行步骤。 | name、order、interface_data、config、origin_interface、sync_fields。 | 属于 `ApiTestCase`，可引用 `ApiInterface`。 | 不叫 `ApiTestStep`。 | 是 |
| UI 页面 | UiPage | 被 UI 自动化识别和操作的页面定义。 | project、module、name、url、description。 | 拥有 `UiElement` 和页面步骤。 | 不是前端路由清单。 | 只读/入口 |
| UI 元素 | UiElement | 页面上可定位和操作的元素。 | page、name、locator_type、locator_value、备用定位、iframe、wait_time。 | 被页面步骤引用。 | 不是视觉组件库组件。 | 只读/入口 |
| UI 测试用例 | UiTestCase | 由多个 UI 页面步骤组合而成的 UI 自动化用例。 | project、module、name、level、front_sql、parametrize、case_flow。 | 包含 `UiCaseStepsDetailed`，产生 UI 执行记录。 | 不是 Playwright 脚本文件本身。 | V2 |
| 测试计划 | TestPlan | V1.0 的用户可见名称，用于组织 API 用例执行。 | 前端显示字段可来自 `ApiTestTaskSuite`。 | V1.0 映射 `ApiTestTaskSuite`，V2 再考虑 API/UI 混合计划。 | 不代表新增通用 `TestPlan` 模型。 | 是，API-only |
| 测试套件 | TestSuite | 可复用的用例集合。 | name、project、case_refs、order、priority。 | V1.0 主要对应 `ApiTestTaskSuite`。 | 不必和未来通用测试计划一一对应。 | 是，沿用现有 |
| 执行记录 | Execution | 一次接口、用例或计划运行产生的状态记录。 | status、start_time、end_time、duration、executor、task_id 等。 | 可关联报告、日志、产物。 | 是抽象，不是单一模型名。 | 是 |
| 报告 | Report | 执行完成后的结果汇总和详情。 | status、success_count、fail_count、error_count、summary、details。 | 来自 API 用例运行、任务套件执行或 UI 执行。 | 不应被 AI 分析覆盖。 | 是 |
| 断言 | Assertion | 对响应或执行结果的验证规则。 | path、operator、expected、actual、message。 | 属于接口、步骤或用例。 | 不是自然语言期望，必须可执行。 | 是 |
| 变量提取器 | Extractor | 从响应或执行结果中提取变量的规则。 | variable_name、source、path、default、required。 | 为后续步骤提供变量。 | 不是环境变量，来源是运行结果。 | V1.1 |
| MCP 工具 | MCPTool / MCP tool | 通过 MCP 暴露给外部 Agent 的 WHartTest 能力。 | name、description、input_schema、permission_level、audit_enabled。 | 调用后访问项目、接口、用例、报告或执行器。 | 不是绕过后端权限的快捷入口；命名以代码 `MCPTool` 为准。 | V1.0 可选只读 |
| AI 任务 | AITask | 一次 AI 生成、分析或建议任务的抽象说法。 | user、project、source_context、input、output、status。 | 可关联接口、用例、报告、工具调用日志。 | 不一定已有同名模型。 | 抽象 |
| 智能体任务 | AgentTask | 多步骤 Agent 执行任务，包含步骤、工具调用和黑板状态。 | goal、status、max_steps、current_step、final_response。 | 拥有 `AgentStep`、`AgentBlackboard`。 | 不等于完整 AI/MCP 审计模型。 | 候选复用 |

## 关键关系

```text
Project
  -> ApiEnvironment -> ApiInterface -> ApiTestCase -> ApiTestCaseStep
  -> ApiTestTaskSuite -> ApiTestTaskExecution -> Report/Execution Detail
  -> UiEnvironmentConfig -> UiPage -> UiElement -> UiTestCase -> UiExecutionRecord
  -> AI/Tool Call Log -> AgentTask/AgentStep 或候选 AIToolAudit
```

## 命名规则

- V1.0 前端可以写“测试计划”，后端必须映射现有 `ApiTestTaskSuite`/`ApiTestTaskExecution`。
- 不新增通用 `TestPlan`，除非 V2 明确进入 API/UI 混合计划。
- API 步骤统一写 `ApiTestCaseStep`。
- 环境必须区分 `ApiEnvironment` 和 `UiEnvironmentConfig`。
- MCP 模型命名以代码 `MCPTool` 为准；协议层工具可以写 “MCP tool”。
- `Execution` 和 `Report` 是抽象词，写接口或模型时必须落到具体已有模型。

## 不做什么

- 不把接口、用例、计划、执行、报告混成一个对象。
- 不让 AI 自己发明业务实体。
- 不在 V1.0 为了术语统一而强行重构所有模型名。
- 不把用户可见“测试计划”等同于新增后端 `TestPlan`。

## 后续开发时如何使用本文件

后续写 Prompt、接口字段、前端菜单和数据库迁移时，应优先使用本文件术语。新增对象前必须说明它与表中对象的区别，并补充 V1.0 实际模型映射。
