# Module 4: AI 与知识库链路

### Teaching Arc
- **Metaphor:** 研究助理带着资料夹去问专家。知识库先找资料，LLM 再组织回答。
- **Opening hook:** LangGraph 聊天不是只把消息丢给模型，它还会注入项目上下文、工具和知识库。
- **Key insight:** LLM 配置、知识库向量检索、MCP 工具是三条可组合的能力线。
- **Why should I care?:** 当 AI 回答不准时，可以判断是模型配置、知识库索引还是工具上下文的问题。

### Code Snippets
File: WHartTest_Django/langgraph_integration/urls.py (lines 23-43)
```py
urlpatterns = [
    path("", include(router.urls)),
    path("providers/", ProviderChoicesAPIView.as_view(), name="provider_choices_api"),
    path("chat/", ChatAPIView.as_view(), name="chat_api"),
    path("chat/resume/", ChatResumeAPIView.as_view(), name="chat_resume_api"),
    path("chat/history/", ChatHistoryAPIView.as_view(), name="chat_history_api"),
    path("knowledge/rag/", KnowledgeRAGAPIView.as_view(), name="knowledge_rag_api"),
]
```

File: WHartTest_Django/knowledge/services.py (lines 203-225)
```py
    def _call_api(self, input_data) -> List:
        is_batch = isinstance(input_data, list)
        data = {"input": input_data, "model": self.model_name}
        try:
            response = self._session.post(
                self.api_base_url,
                json=data,
                headers=self._build_headers(),
                timeout=1200,
            )
```

### Interactive Elements
- Flow animation: question -> RAG -> vector store -> LLM -> answer.
- Code translation: embedding API call.
- Quiz: diagnose stale knowledge answers.

### Connections
- Previous module: HTTP routing.
- Next module: automation engines.

