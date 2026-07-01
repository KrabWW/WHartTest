# ADR-0002：OpenHands 作为开发侧 Agent，不作为 V1 产品核心运行时

Status: Accepted  
Date: 2026-07-01

## 背景

OpenHands 是面向代码智能体和开发自动化的工具，适合在仓库中执行代码修改、Issue 拆解、PR 生成、自动化任务等。WHartTest 的 V1.0 核心是 API 测试资产设计、执行和报告分析，需要产品内可控 AI 工作流。

## 决策

V1.0 不把 OpenHands 作为产品核心运行时。OpenHands 作为开发侧 AI 编程工具，用于辅助开发 WHartTest 本身。后续仅在代码型任务中考虑集成。

## 原因

- OpenHands 的默认对象是代码仓库和工程任务。
- WHartTest 的默认对象是项目、接口、用例、任务套件、执行和报告。
- LangGraph 更适合产品内状态机、人工确认和工具编排。
- OpenHands 权限边界更重，嵌入用户产品会增加安全和审计复杂度。

## 影响

- 产品内 AI 编排继续使用 LangGraph/LangChain。
- V1.0 AI 只覆盖断言建议和失败分析。
- MCP 工具继续作为外部 Agent 访问 WHartTest 的协议。
- OpenHands 可用于开发侧代码生成、重构、测试脚本修复和 PR 自动化。

## 风险

- 团队可能误把 OpenHands 当成通用 AI 平台替代品。
- 后续如果需要代码型 Agent，仍需设计权限、沙箱和仓库访问边界。

## 替代方案

1. 用 OpenHands 替代 LangGraph：不适合测试平台的结构化业务工作流。
2. 完全不使用 OpenHands：会错过开发侧代码自动化价值。
3. 把 OpenHands 作为可选外部 Agent 后端：适合 V2/V3 的代码型任务。

## 后续观察点

- 是否需要 AI 自动生成或修改 Playwright 脚本。
- 是否需要从失败报告自动创建修复 PR。
- 是否需要 Issue 到实现任务的自动化。

## 后续开发时如何使用本文件

当需求声称“接入 OpenHands 能提升 V1.0 AI 能力”时，先检查它是否属于代码型任务。断言建议、失败分析、保存 API 用例、执行任务套件等产品内能力，不得依赖 OpenHands。若要让 AI 修改仓库代码或测试脚本，必须另起 V2/V3 设计并补权限、沙箱和审计方案。

## 不做什么

V1.0 不让 OpenHands 直接修改用户测试资产，不作为在线 AI 助手，不参与普通断言生成和失败分析流程。
