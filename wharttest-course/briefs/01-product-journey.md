# Module 1: 先看一次完整旅程

### Teaching Arc
- **Metaphor:** 机场行李传送带。用户提交的需求像行李牌，多个服务按站点接力处理。
- **Opening hook:** 你在页面里上传需求或点一次生成，背后不是一个函数在工作，而是一条跨服务流水线。
- **Key insight:** 先理解端到端旅程，再读单个文件会轻松很多。
- **Why should I care?:** 以后让 AI 改功能时，可以说明“这个变化会经过前端、Django、LLM、数据库和执行器”，避免只改一处。

### Code Snippets
File: docker-compose.yml (lines 52-67)
```yaml
  backend:
    image: ${DOCKER_BACKEND_IMAGE:-ghcr.io/mgdaaslab/wharttest-backend:latest}
    container_name: wharttest-backend
    ports:
      - "8912:8000"
    volumes:
      - ./data:/app/data
      - backend-static:/app/static
      - ./WHartTest_Skills:/app/bundled_skills:ro
```

### Interactive Elements
- Code translation: Docker backend service.
- Data flow animation: Browser -> Vue -> Django -> AI/DB -> report.
- Quiz: where to look first for a symptom.

### Reference Files to Read
- content-philosophy: learn by tracing, code translations, quizzes.
- gotchas: walls of text, missing interactive elements.
- interactive-elements: message flow, quizzes, callouts.

### Connections
- Previous module: none.
- Next module: introduces the six actors individually.

