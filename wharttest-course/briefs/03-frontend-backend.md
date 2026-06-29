# Module 3: 前端怎样找到后端

### Teaching Arc
- **Metaphor:** 快递面单。前端写收件地址、身份凭证和语言偏好，后端按路由分发。
- **Opening hook:** 页面按钮不直接改数据库，它先把请求打包给统一 request 层。
- **Key insight:** 前端 `request.ts` 是出口，Django `urls.py` 是分拣中心。
- **Why should I care?:** 遇到“页面没数据”时，知道要查 baseURL、token、后端 URL 注册三件事。

### Code Snippets
File: WHartTest_Vue/src/utils/request.ts (lines 36-43)
```ts
const service = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 600000,
  headers: {
    'Content-Type': 'application/json',
  },
});
```

File: WHartTest_Django/wharttest_django/urls.py (lines 149-169)
```py
    path("api/", include(router.urls)),
    path("api/", include(projects_router.urls)),
    path("api/lg/", include("langgraph_integration.urls")),
    path("api/mcp_tools/", include("mcp_tools.urls")),
    path("api/", include("api_keys.urls")),
    path("api/knowledge/", include("knowledge.urls")),
    path("api/prompts/", include("prompts.urls")),
    path("api/requirements/", include("requirements.urls")),
    path("api/orchestrator/", include("orchestrator_integration.urls")),
    path("api/", include("testcase_templates.urls")),
    path("api/ui-automation/", include("ui_automation.urls")),
```

### Interactive Elements
- Code translation: axios instance and Django include routes.
- Flow diagram: button -> request.ts -> /api/... -> viewset.
- Quiz: debug 401, wrong URL, or missing route.

### Connections
- Previous module: actors.
- Next module: AI and RAG internals.

