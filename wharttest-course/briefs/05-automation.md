# Module 5: 自动化执行链路

### Teaching Arc
- **Metaphor:** 遥控车和控制塔。网页发指令，Django 控制塔转发，本地 Actuator 开浏览器执行。
- **Opening hook:** UI 自动化不是 Django 服务器自己点浏览器，而是通过 WebSocket 找在线执行器。
- **Key insight:** Django 负责排队和转发，Actuator 负责真实 Playwright 操作。
- **Why should I care?:** 看到“没有可用执行器”时，知道不是前端按钮坏了，而是执行器连接或 WebSocket 链路坏了。

### Code Snippets
File: WHartTest_Django/ui_automation/consumers.py (lines 205-230)
```py
    async def route_message(self, socket_data: SocketDataModel):
        func_name = socket_data.data.func_name
        func_args = socket_data.data.func_args

        if self.is_actuator:
            handler_map = {
                UiSocketEnum.STEP_RESULT: self.handle_step_result,
                UiSocketEnum.PAGE_STEP_RESULT: self.handle_page_step_result,
                UiSocketEnum.CASE_RESULT: self.handle_case_result,
                UiSocketEnum.SET_ACTUATOR_INFO: self.handle_set_actuator_info,
            }
        else:
            handler_map = {
                UiSocketEnum.PAGE_STEPS: self.handle_execute_page_steps,
                UiSocketEnum.TEST_CASE: self.handle_execute_test_case,
                UiSocketEnum.TEST_CASE_BATCH: self.handle_execute_batch,
                UiSocketEnum.STOP_EXECUTION: self.handle_stop_execution,
            }
```

File: WHartTest_Actuator/websocket_client.py (lines 64-85)
```py
    async def connect(self) -> bool:
        try:
            connect_url = build_websocket_connect_url(self.url, self.actuator_id)
            origin = build_websocket_origin(self.url)
            connect_kwargs = {
                'ping_interval': 30,
                'ping_timeout': 10,
                'close_timeout': 10,
            }
            if origin:
                connect_kwargs['origin'] = origin

            self.websocket = await websockets.connect(
                connect_url,
                **connect_kwargs,
            )
            self.connected = True
```

### Interactive Elements
- Data flow animation: web user -> Django consumer -> actuator -> result.
- Code translation: handler map.
- Quiz: debug offline actuator.

### Connections
- Previous module: AI and tools.
- Next module: deployment and debugging map.

