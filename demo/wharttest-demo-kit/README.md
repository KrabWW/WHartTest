# WHartTest Demo Kit

This kit provides a small demo business system and ready-to-upload documents for WHartTest onboarding.

## Files

- `docs/智能商城订单系统需求说明.md`: upload this to WHartTest `需求管理`.
- `docs/智能商城API接口说明.md`: use this when creating API automation cases.
- `docs/WHartTest导入操作清单.md`: step-by-step checklist for WHartTest.
- `app.py`: demo web pages and API service.
- `tests/test_demo_app.py`: smoke tests for the demo API.

## Start The Demo App

From this directory:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app:app --host 127.0.0.1 --port 18080 --reload
```

Open:

```text
http://127.0.0.1:18080
```

Demo account:

```text
demo / demo123456
```

## WHartTest Target Address

Use this URL in UI automation environment configuration:

```text
http://host.docker.internal:18080
```

If WHartTest is not running in Docker, use:

```text
http://127.0.0.1:18080
```

## Basic Flow For WHartTest

1. Go to `需求管理`.
2. Upload `docs/智能商城订单系统需求说明.md`.
3. Run AI module splitting.
4. Review the split modules and start requirement review.
5. Go to `测试用例管理`.
6. Generate functional test cases from the requirement modules.
7. Use selected cases to generate UI automation scripts.
8. Configure UI automation target address as `http://host.docker.internal:18080`.

## Run Smoke Tests

```powershell
python -m pytest tests -q
```
