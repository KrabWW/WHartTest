# WHartTest Demo Kit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local demo kit with uploadable requirement/API documents and a small runnable web/API app for WHartTest onboarding.

**Architecture:** Add an isolated `demo/wharttest-demo-kit` package. The demo app is a single FastAPI service serving both HTML pages and JSON APIs with in-memory data. Documentation files are plain Markdown so they can be uploaded directly into WHartTest.

**Tech Stack:** Python, FastAPI, Uvicorn, pytest, Markdown documentation, PowerShell zip packaging.

---

### Task 1: Demo Documents

**Files:**
- Create: `demo/wharttest-demo-kit/docs/智能商城订单系统需求说明.md`
- Create: `demo/wharttest-demo-kit/docs/智能商城API接口说明.md`
- Create: `demo/wharttest-demo-kit/docs/WHartTest导入操作清单.md`

- [x] **Step 1: Write the requirement document**

Create a Markdown requirement document covering login, product browsing, cart management, order submission, order query, and error handling.

- [x] **Step 2: Write the API document**

Create a Markdown API document covering `POST /api/login`, `GET /api/products`, cart APIs, and order APIs.

- [x] **Step 3: Write the WHartTest import checklist**

Create a short checklist explaining which file to upload first and which WHartTest module to use.

### Task 2: Demo App

**Files:**
- Create: `demo/wharttest-demo-kit/app.py`
- Create: `demo/wharttest-demo-kit/requirements.txt`
- Create: `demo/wharttest-demo-kit/README.md`

- [x] **Step 1: Implement the FastAPI app**

Expose HTML pages at `/`, `/products`, `/cart`, and `/orders`; expose API endpoints under `/api`.

- [x] **Step 2: Add stable UI selectors**

Use `data-testid` attributes for login fields, product cards, cart buttons, and order records.

- [x] **Step 3: Document startup and WHartTest usage**

Document `python -m venv .venv`, dependency installation, and `uvicorn app:app --reload --port 18080`.

### Task 3: Verification

**Files:**
- Create: `demo/wharttest-demo-kit/tests/test_demo_app.py`

- [x] **Step 1: Add API smoke tests**

Test health, login success/failure, product list, cart add/list, order creation, and order query.

- [x] **Step 2: Run tests**

Run `python -m pytest demo/wharttest-demo-kit/tests -q`.

- [x] **Step 3: Start the app and verify one live endpoint**

Run Uvicorn on port `18080`, verify `http://127.0.0.1:18080/api/health`, and stop the server only if it was started solely for verification.

### Task 4: Package

**Files:**
- Create: `C:\Users\Administrator\Downloads\wharttest-demo-kit.zip`

- [x] **Step 1: Zip the kit**

Package `demo/wharttest-demo-kit` into the Downloads folder.

- [x] **Step 2: Verify package contents**

List the zip entries and confirm docs, app, requirements, README, and tests are present.
