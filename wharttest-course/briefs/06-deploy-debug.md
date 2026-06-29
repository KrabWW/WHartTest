# Module 6: 部署与排错地图

### Teaching Arc
- **Metaphor:** 城市地铁图。服务是站点，端口是站台号，日志是列车到站记录。
- **Opening hook:** 一个 monorepo 项目最难的不是读某个函数，而是知道故障在第几站。
- **Key insight:** docker-compose、Celery、Redis、Postgres、Qdrant、MCP、Actuator 形成运行时地图。
- **Why should I care?:** 出问题时可以先缩小范围，再让 AI 针对某个服务查日志或代码。

### Code Snippets
File: WHartTest_Django/api_testtasks/tasks.py (lines 8-18)
```py
@shared_task
def execute_api_task_async(execution_id):
    """Async celery task for executing a test task suite."""
    logger.info(f"Starting async task execution [ID={execution_id}]")
    try:
        ApiTestTaskExecutionService.execute_task_async(execution_id)
        logger.info(f"Async task execution [ID={execution_id}] completed")
        return True
    except Exception as e:
        logger.error(f"Async task execution [ID={execution_id}] failed: {str(e)}")
        return False
```

### Interactive Elements
- Pattern cards: service, queue, DB, vector DB, browser runner.
- Code translation: Celery task.
- Quiz: choose first log to inspect.

### Connections
- Previous module: automation runtime.
- Next module: none; ends with reading route.

