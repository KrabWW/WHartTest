from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion
import django.utils.timezone


class Migration(migrations.Migration):

    dependencies = [
        ("projects", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("langgraph_integration", "0025_alter_llmconfig_provider"),
    ]

    operations = [
        migrations.CreateModel(
            name="AIToolAuditLog",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("task_id", models.CharField(blank=True, default="", max_length=128, verbose_name="任务ID")),
                ("source", models.CharField(max_length=40, verbose_name="来源")),
                ("tool_name", models.CharField(max_length=120, verbose_name="工具名称")),
                ("tool_level", models.CharField(blank=True, default="", max_length=40, verbose_name="工具级别")),
                ("input_summary", models.TextField(blank=True, default="", verbose_name="输入摘要")),
                ("output_summary", models.TextField(blank=True, default="", verbose_name="输出摘要")),
                ("wrote_data", models.BooleanField(default=False, verbose_name="是否写入数据")),
                ("target_object", models.CharField(blank=True, default="", max_length=255, verbose_name="目标对象")),
                ("confirmed_by_user", models.BooleanField(default=False, verbose_name="用户是否确认")),
                ("started_at", models.DateTimeField(default=django.utils.timezone.now, verbose_name="开始时间")),
                ("ended_at", models.DateTimeField(blank=True, null=True, verbose_name="结束时间")),
                (
                    "status",
                    models.CharField(
                        choices=[("success", "Success"), ("failed", "Failed")],
                        default="success",
                        max_length=20,
                        verbose_name="状态",
                    ),
                ),
                ("error_message", models.TextField(blank=True, default="", verbose_name="错误信息")),
                ("created_at", models.DateTimeField(auto_now_add=True, verbose_name="创建时间")),
                (
                    "project",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="ai_tool_audit_logs",
                        to="projects.project",
                        verbose_name="项目",
                    ),
                ),
                (
                    "user",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="ai_tool_audit_logs",
                        to=settings.AUTH_USER_MODEL,
                        verbose_name="用户",
                    ),
                ),
            ],
            options={
                "verbose_name": "AI/MCP工具审计日志",
                "verbose_name_plural": "AI/MCP工具审计日志",
                "ordering": ["-created_at"],
                "indexes": [
                    models.Index(fields=["user", "created_at"], name="langgraph_i_user_id_f5e2fb_idx"),
                    models.Index(fields=["project", "created_at"], name="langgraph_i_project_7b2f5d_idx"),
                    models.Index(fields=["source", "tool_name"], name="langgraph_i_source_0b4b35_idx"),
                    models.Index(fields=["status", "created_at"], name="langgraph_i_status_0b041f_idx"),
                ],
            },
        ),
    ]
