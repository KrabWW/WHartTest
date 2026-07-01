# ADR-0001：以 WHartTest 为核心底座，而不是 fork Hoppscotch

Status: Accepted  
Date: 2026-07-01

## 背景

目标产品是 AI/MCP 驱动的自动化测试设计与执行工作台。Hoppscotch 的 API 调试体验很好，但 WHartTest 当前已经拥有 Django/DRF 后端、Vue 前端、API 测试、UI 自动化、LangGraph、MCP、任务中心等领域能力。

## 决策

以 WHartTest 为核心底座继续演进，不 fork Hoppscotch 作为主项目。Hoppscotch 只作为 API 工作台交互和信息架构参考。

V1.0 后端继续复用现有 API 测试模型：`ApiTestCase`、`ApiTestCaseStep`、`ApiTestTaskSuite`、`ApiTestTaskExecution`。用户界面可以叫“测试计划”，但不新增通用 `TestPlan` 模型。

## 原因

- WHartTest 的领域模型更接近目标产品。
- WHartTest 已有 Python/Django/MCP/LangGraph 基础，适合继续扩展 AI 工作流。
- fork Hoppscotch 会引入 NestJS、Vue monorepo、Rust/Tauri 等额外复杂度。
- 当前主要问题是 API 闭环和 UI 工作台化，不是缺少 API 客户端技术。

## 影响

- 后端继续围绕 Django/DRF 演进。
- 前端在现有 Vue/Arco 基础上重构 API 工作台体验。
- 需要自己设计 Hoppscotch 风格的 API 工作台组件。
- 不直接继承 Hoppscotch 的后端、数据模型和部署方式。
- V1.0 不通过新增通用模型来解决 API/UI 混合计划问题。

## 风险

- UI 改造需要较多前端设计工作。
- WHartTest 现有页面偏后台，直接复用会影响体验。
- 需要补一个工作台适配层，连接现有 API 模型和新交互。

## 替代方案

1. fork Hoppscotch：交互起点好，但业务测试平台能力不足。
2. 从零新建项目：架构可控，但浪费现有 WHartTest 能力。
3. 只做 WHartTest 皮肤修改：成本低，但无法解决工作流问题。

## 后续观察点

- API 工作台是否能在不大改后端的情况下跑通闭环。
- 现有模型是否需要轻量适配字段。
- 前端组件是否能沉淀成可复用工作台框架。

## 后续开发时如何使用本文件

当需求涉及“是否 fork Hoppscotch”“是否更换后端/前端技术栈”“是否新增通用测试计划模型”时，先引用本 ADR。V1.0 任务应优先适配现有 WHartTest 模型；如确实需要新增核心模型，必须新增 ADR 并说明为什么现有模型无法支撑。

## 不做什么

不迁移到 Hoppscotch 技术栈，不复制其品牌视觉，不把产品定位改成通用 API 客户端。
