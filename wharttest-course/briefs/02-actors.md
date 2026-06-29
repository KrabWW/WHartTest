# Module 2: 认识六个子系统

### Teaching Arc
- **Metaphor:** 一支拍摄团队。导演、摄影、剪辑、道具、外联都在同一片场，但各做各的事。
- **Opening hook:** monorepo 不是一个大文件夹乱放，而是一套产品的多个角色放在同一个仓库。
- **Key insight:** 每个目录有边界：Vue 管界面，Django 管业务，Actuator 管浏览器动作，MCP/Skills 管 Agent 工具。
- **Why should I care?:** 你可以更准确地指挥 AI：“这个应该改前端服务，不要动 Django 模型。”

### Code Snippets
File: WHartTest_Vue/src/router/index.ts (lines 87-100)
```ts
      {
        path: 'llm-configs',
        name: 'LlmConfigManagement',
        component: LlmConfigManagementView,
      },
      {
        path: 'langgraph-chat',
        name: 'LangGraphChat',
        component: LangGraphChatView,
      },
      {
        path: 'knowledge-management',
        name: 'KnowledgeManagement',
        component: KnowledgeManagementView,
      },
```

### Interactive Elements
- Visual file tree: six directories.
- Group chat animation: six subsystems negotiating responsibility.
- Quiz: choose which subsystem owns a change.

### Connections
- Previous module: full user journey.
- Next module: frontend/backend request path.

