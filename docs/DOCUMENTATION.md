# Assessify — Technical Project Documentation

## Table of Contents
1. [Project Overview](#1-project-overview)
2. [Functional & Non-Functional Requirements](#2-functional--non-functional-requirements)
3. [System Architecture & Request Flow](#3-system-architecture--request-flow)
4. [Database Design & Relationships](#4-database-design--relationships)
5. [AI Generation Pipeline](#5-ai-generation-pipeline)
6. [Security & Authentication Flow](#6-security--authentication-flow)
7. [API Reference (with Sample Payloads)](#7-api-reference-with-sample-payloads)
8. [Frontend Modules Guide](#8-frontend-modules-guide)
9. [Configuration Reference](#9-configuration-reference)
10. [Testing & Verification](#10-testing--verification)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. Project Overview

**Assessify** is a full-stack AI Assessment Generator built with **Java 21, Spring Boot 4.2, Spring AI 2.1, React 19, and MySQL 8**. It automates creating technical **MCQ** and **coding interview assessments** while keeping a **human-in-the-loop review** step before saving questions to the database.

### Problem Solved
Manually writing balanced technical assessments with distractors, explanations, constraints, and sample test cases is slow. Basic LLM demos often suffer from wrong-language answers, duplicate options, invalid JSON, or unreviewed hallucinations. Assessify addresses all of these with strict language locking, structural/accuracy validation, pre-save editing, dual-LLM routing, and export tools.

---

## 2. Functional & Non-Functional Requirements

### Functional Requirements
- **Authentication:** User registration (BCrypt hashing, email uniqueness check) and JWT login.
- **Role-Based Access Control:** `USER` (own assessments & profile) and `ADMIN` (platform stats, user/role management, all assessments).
- **AI MCQ Generation:** Select language/subject, topic, difficulty (`Easy`, `Medium`, `Hard`), and count (`1–20`), returning 4 distinct options, 1 correct answer, and explanation.
- **AI Coding Generation:** Generate problem statements, constraints, input/output formats, sample test cases, and step-by-step explanations.
- **Pre-Save Review:** Edit question text, options, correct answer, coding details, sample cases, or delete unwanted questions before persisting.
- **Assessment Management:** Save, search, filter (type/difficulty), sort, view, edit, delete, and export (**JSON** & **Printable PDF**).
- **Admin Dashboard:** Real-time metrics, SVG donut chart, difficulty bars, searchable/filterable Recent Users, Recent Assessments, and quick-view modals.

### Non-Functional Requirements
- **Security:** Stateless JWT, BCrypt, no secrets committed to Git, per-user data isolation (`findByIdAndUserId`), CORS restricted to `http://localhost:5173`.
- **Reliability:** Automatic fallback from `gemini-flash-latest` to `gemini-flash-lite-latest` on timeout/`429`/`503`; optional local **Ollama** fallback for offline development.
- **Data Integrity:** `TEXT` columns for long AI outputs, cascading deletes with `orphanRemoval = true`, safeguards preventing self-delete, self-demotion, deleting the last `ADMIN`, or deleting users with existing assessments.

---

## 3. System Architecture & Request Flow

```mermaid
flowchart TB
    subgraph Client ["Frontend (React 19 + Vite 8)"]
        UI["Pages: Auth / Dashboard / Generators / My Assessments / Profile / Admin"]
        API["Api.js (apiFetch + JWT Bearer)"]
        EXP["exportUtils.js (JSON / Printable PDF)"]
    end

    subgraph Server ["Backend (Spring Boot 4.2 + Java 21)"]
        FIL["JwtAuthenticationFilter"]
        SEC["SecurityConfig (Stateless + RBAC)"]
        CTRL["Controllers (Auth / Assessment / Coding / Profile / Admin)"]
        SVC["Services (AssessmentAI / CodingAI / Assessment / Admin / Profile)"]
        LLM["LlmClientService (auto | gemini | ollama)"]
        VAL["McqQualityValidator"]
        EXC["GlobalExceptionHandler"]
        REPO["Spring Data JPA Repositories"]
    end

    subgraph External ["AI & Storage"]
        GEM["Google Gemini Flash API (REST HTTP/1.1)"]
        OLL["Local Ollama (Spring AI ChatClient)"]
        DB[("MySQL 8: ai_assessment_db")]
    end

    UI --> API
    UI --> EXP
    API -->|HTTP + Authorization: Bearer| FIL
    FIL --> SEC --> CTRL --> SVC
    SVC --> LLM
    LLM -->|Primary when key set| GEM
    LLM -->|Fallback / Offline| OLL
    SVC --> VAL
    SVC --> REPO --> DB
    CTRL -.->|Exceptions| EXC
```

---

## 4. Database Design & Relationships

| Table | Purpose | Key Columns & Constraints |
| --- | --- | --- |
| `app_users` | Accounts & roles | `id` (PK), `full_name`, `email` (UNIQUE), `password` (BCrypt), `role` (`USER`/`ADMIN`) |
| `assessments` | Assessment metadata | `id` (PK), `title`, `topic`, `difficulty`, `question_type`, `number_of_questions`, `created_at`, `user_id` (FK → `app_users.id`) |
| `questions` | MCQ & Coding questions | `id` (PK), `question_text` (`TEXT`), `question_type`, `explanation` (`TEXT`), `title`, `problem_statement` (`TEXT`), `constraints` (`TEXT`), `input_format` (`TEXT`), `output_format` (`TEXT`), `assessment_id` (FK → `assessments.id`) |
| `question_options` | MCQ answer choices | `id` (PK), `option_text`, `correct` (BOOLEAN), `question_id` (FK → `questions.id`) |
| `coding_sample_cases` | Coding I/O examples | `id` (PK), `input` (`TEXT`), `output` (`TEXT`), `question_id` (FK → `questions.id`) |

### Relationships
- One `AppUser` → many `Assessment` records.
- One `Assessment` → many `Question` records (`cascade = ALL`, `orphanRemoval = true`).
- One MCQ `Question` → many `QuestionOption` records (`cascade = ALL`, `orphanRemoval = true`).
- One Coding `Question` → many `CodingSampleCase` records (`cascade = ALL`, `orphanRemoval = true`).

---

## 5. AI Generation Pipeline

1. **Provider Selection (`LlmClientService`):**
   - `ai.provider=auto` (default): uses **Gemini Flash** whenever `GEMINI_API_KEY` is non-blank; otherwise falls back to **local Ollama**.
   - `ai.provider=gemini`: always calls Gemini REST API (`responseMimeType: "application/json"`, `temperature: 0.2`, `HTTP/1.1`, `60s` timeout). On timeout/`429`/`503`, retries once with `gemini-flash-lite-latest`.
   - `ai.provider=ollama`: always uses Spring AI `ChatClient` connected to `http://localhost:11434`.
2. **Language Locking:**
   - Combines `language` + `topic` (e.g., `Java - Arrays`).
   - Adds strict language-specific rules (e.g., forbids JS methods like `push()`, `pop()`, `console.log`, `let`, `const`, `===` on Java requests).
3. **Flexible JSON Parsing (`AssessmentAIService`):**
   - Strips Markdown fences if emitted.
   - Accepts both compact format (`options: String[]` + `answerIndex`) and object format (`options: [{ optionText, correct }]`).
   - Skips any `thought: true` blocks returned by reasoning-enabled Gemini models.
   - Supplies a clear fallback note if a small local model omits `explanation`.
4. **Per-Question Validation (`McqQualityValidator`):**
   - Rejects empty/placeholder questions, duplicate questions, `< 4` or duplicate options, wrong correct-answer count (`!= 1`), cross-language leaks, truncated options ending in `=`/`:`, C-style `int a[5]` declarations marked correct, and nonexistent Java array methods (`resize()`, `append()`, `.length =`).
   - Keeps every valid unique question and only tops up missing ones.
5. **Bias Removal:**
   - Calls `Collections.shuffle(q.getOptions())` so the correct answer is evenly distributed across A/B/C/D.

---

## 6. Security & Authentication Flow

```mermaid
sequenceDiagram
    participant U as React Frontend
    participant A as AuthController / AuthService
    participant F as JwtAuthenticationFilter
    participant R as Protected Controller

    U->>A: POST /api/auth/login (email, password)
    A->>A: Verify BCrypt password
    A-->>U: 200 OK { "token": "<JWT>" } (or 401 Invalid email or password)
    U->>U: Store JWT in localStorage
    U->>F: Request with Authorization: Bearer <JWT>
    F->>F: Validate signature & expiry, load AppUser, set SecurityContext
    F->>R: Forward request (checked against ROLE_USER / ROLE_ADMIN)
    R-->>U: 200 OK JSON (or 401/403 JSON -> frontend triggers logout on 401)
```

---

## 7. API Reference (with Sample Payloads)

### `POST /api/auth/register` (Public)
```json
{
  "fullName": "Alex Kumar",
  "email": "alex@example.com",
  "password": "Password@123"
}
```
Response: `201 Created` (`"User registered successfully!"`) | `409 Conflict` (email exists) | `400 Bad Request` (validation).

### `POST /api/auth/login` (Public)
```json
{
  "email": "alex@example.com",
  "password": "Password@123"
}
```
Response: `200 OK` `{ "token": "<jwt>" }` | `401 Unauthorized` `{ "message": "Invalid email or password" }`.

### `GET /api/assessments/ai-status` (Authenticated)
Response: `200 OK`
```json
{
  "provider": "gemini",
  "model": "gemini-flash-latest",
  "geminiConfigured": true,
  "configuredMode": "auto"
}
```

### `POST /api/assessments/generate-mcq` (Authenticated)
```json
{
  "language": "Java",
  "topic": "Arrays",
  "difficulty": "Medium",
  "numberOfQuestions": 5
}
```
Response: `200 OK`
```json
{
  "questions": [
    {
      "questionText": "Which field returns the number of elements in a Java array?",
      "options": [
        { "optionText": "arr.size()", "correct": false },
        { "optionText": "arr.length", "correct": true },
        { "optionText": "arr.count()", "correct": false },
        { "optionText": "arr.len", "correct": false }
      ],
      "explanation": "Java arrays expose a final length field containing their fixed capacity."
    }
  ]
}
```

### `POST /api/assessments/generate-coding` (Authenticated)
```json
{
  "language": "Java",
  "topic": "Arrays",
  "difficulty": "Easy",
  "numberOfQuestions": 3
}
```
Returns `{ "questions": [{ title, problemStatement, constraints, inputFormat, outputFormat, sampleCases: [{ input, output }], explanation }] }`.

### Other Endpoints
- `POST /api/assessments/save` — Save reviewed assessment (`201 Created`).
- `GET /api/assessments` / `GET /api/assessments/{id}` — Own assessments only.
- `PUT /api/assessments/{id}` — Replace metadata & nested questions atomically.
- `DELETE /api/assessments/{id}` — Delete own assessment.
- `GET /api/assessments/stats/summary` — User dashboard metrics.
- `GET /api/profile`, `PUT /api/profile/update`, `PUT /api/profile/change-password`.
- `GET /api/admin/dashboard/stats` (`ADMIN` only).
- `GET /api/admin/users`, `GET /api/admin/users/{id}`, `PUT /api/admin/users/{id}/role`, `DELETE /api/admin/users/{id}` (`ADMIN` only).
- `GET /api/admin/assessments`, `DELETE /api/admin/assessments/{id}` (`ADMIN` only).

---

## 8. Frontend Modules Guide

| File | Responsibility |
| --- | --- |
| `src/App.jsx` | App shell, auth state, sidebar with real user profile, `MCQGenerator` (with pre-save editor), `MyAssessments` (filter/sort/edit/export), and user `Dashboard` |
| `src/CodingGenerator.jsx` | Coding generator form + pre-save inline editor (including sample test cases) |
| `src/AdminDashboard.jsx` | Interactive admin dashboard: clickable KPI cards, Quick Actions, SVG donut chart, difficulty bars, searchable/filterable Recent Users & Assessments, quick-view modals |
| `src/AdminAssessmentManagement.jsx` | Admin table for all users' assessments with search, filter, view modal, export, and delete |
| `src/UserManagement.jsx` | Admin user table with search, role updates, view modal, and guarded deletion |
| `src/Profile.jsx` | View profile, update full name (syncs sidebar via `profile-updated` event), change password |
| `src/Login.jsx` / `src/Register.jsx` | Auth views with password visibility toggle and clean JSON error parsing |
| `src/AiStatusBadge.jsx` | Live pill showing whether `Gemini Flash` or `Ollama Local` is active |
| `src/Api.js` | Shared `apiFetch` (JWT injection + `401` logout event) and `getApiError` helper |
| `src/exportUtils.js` | Client-side `.json` download and printable HTML/PDF assessment sheet generator |

---

## 9. Configuration Reference

Environment variables (defined in `ai-assessment-generator/.env.example`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `DB_USERNAME` | `root` | MySQL username |
| `DB_PASSWORD` | *(required)* | MySQL password |
| `JWT_SECRET` | *(required)* | Base64-encoded 32-byte HMAC signing key |
| `AI_PROVIDER` | `auto` | `auto`, `gemini`, or `ollama` |
| `GEMINI_API_KEY` | *(empty)* | Free key from Google AI Studio |
| `GEMINI_MODEL` | `gemini-flash-latest` | Primary Gemini model ID |

---

## 10. Testing & Verification

- **Unit tests (no DB/AI required):**
  ```powershell
  cd ai-assessment-generator
  mvn test -Dtest=McqQualityValidatorTest
  ```
  Covers 9 validation scenarios: valid Java MCQ, duplicate options, wrong correct-answer count, JavaScript leak in Java topic, truncated options (`=`), C-style array declarations, invalid `resize()`/`append()` methods, duplicate batch questions, and placeholder rejection.
- **Frontend lint & build:**
  ```powershell
  cd frontend
  npm run lint
  npm run build
  ```

---

## 11. Troubleshooting

| Issue | Cause | Fix |
| --- | --- | --- |
| `Access denied for user 'root'@'localhost'` | `DB_PASSWORD` env var not set | Run `setx DB_PASSWORD "..."` and reopen terminal |
| `Port 8080 was already in use` | Old backend process still running | Stop the process using port `8080` |
| Badge shows `Ollama Local` instead of `Gemini Flash` | `GEMINI_API_KEY` not visible to backend process | Run `setx GEMINI_API_KEY "..."` and restart backend |
| `HTTP 429` from Gemini | Free-tier rate limit reached | Wait a minute; app auto-tries `gemini-flash-lite-latest` |
| `CORS error` in browser | Frontend running on a different port | Ensure Vite runs on `http://localhost:5173` (or update `SecurityConfig`) |
