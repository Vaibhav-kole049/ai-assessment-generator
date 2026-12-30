# Assessify — AI Assessment Generator

A full-stack **AI-powered Assessment Generator** built with **Java 21, Spring Boot 4, Spring AI, Google Gemini Flash, Ollama, MySQL 8, and React 19**.

Instructors and admins can generate **MCQ** and **coding interview assessments** by language, topic, and difficulty, review and edit AI-generated questions *before* saving, manage users/assessments through an interactive admin dashboard, and export assessments as **JSON** or **printable PDF**.

---

## Features

| Feature | Description |
| --- | --- |
| **AI MCQ Generator** | Generates unique MCQs with 4 distinct options, 1 verified answer, and technical explanations |
| **AI Coding Generator** | Generates programming problems with problem statement, constraints, I/O formats, sample cases, and explanations |
| **Dual-LLM Engine** | Automatically uses **Google Gemini Flash** (fast, high accuracy) when `GEMINI_API_KEY` is set, with seamless fallback to **local Ollama** via Spring AI |
| **Strict Language Lock** | Dedicated `Language / Subject` selector (`Java`, `Spring Boot`, `SQL`, `DSA`, `JavaScript`, `Python`, `C++`, `C`) + cross-language leak detection |
| **Human-in-the-Loop Review** | Inline **Edit** and **Delete** controls on generated questions *before* saving to the database |
| **Quality Validation Pipeline** | Filters duplicates, placeholder text, malformed/truncated options, C-style Java arrays, and invalid array methods; shuffles A/B/C/D positions |
| **Export Assessments** | Download saved assessments as structured **JSON** or **printable PDF** sheets |
| **Auth & RBAC** | Stateless **JWT authentication**, **BCrypt** password hashing, `USER`/`ADMIN` roles, and per-user data isolation |
| **Interactive Admin Dashboard** | Clickable KPI cards, SVG donut & difficulty charts, searchable/filterable Recent Users & Assessments, role management, and quick-view modals |
| **Profile Management** | View/update name and change password securely |

---

## Architecture

```mermaid
flowchart LR
    UI["React 19 + Vite Frontend"] -->|REST + JWT Bearer| SEC["Spring Security + JwtAuthenticationFilter"]
    SEC --> CTRL["REST Controllers"]
    CTRL --> SVC["Business & AI Services"]
    SVC --> LLM["LlmClientService (auto | gemini | ollama)"]
    LLM -->|Primary when key set| GEM["Google Gemini Flash API"]
    LLM -->|Fallback / Offline| OLL["Local Ollama (Spring AI ChatClient)"]
    SVC --> VAL["McqQualityValidator"]
    SVC --> JPA["Spring Data JPA / Hibernate"]
    JPA --> DB["MySQL 8 (ai_assessment_db)"]
```

---

## Tech Stack

- **Backend:** Java 21, Spring Boot 4.2.0, Spring Security, Spring Data JPA / Hibernate, Spring AI 2.1.0, `jjwt` 0.13.0, Java 21 `HttpClient`
- **AI Models:** Google Gemini Flash (`gemini-flash-latest` with `gemini-flash-lite-latest` fallback) & Ollama (`qwen2.5:3b-instruct` / `qwen2.5:7b-instruct`)
- **Database:** MySQL 8 (`ai_assessment_db`)
- **Frontend:** React 19, Vite 8, CSS, pure SVG charts

---

## Database Schema

5 JPA entities connected via `@ManyToOne` / `@OneToMany` (`CASCADE ALL`, `orphanRemoval = true`):

- **`app_users`** — `id`, `full_name`, `email` (unique), `password` (BCrypt), `role` (`USER` | `ADMIN`)
- **`assessments`** — `id`, `title`, `topic`, `difficulty`, `question_type`, `number_of_questions`, `created_at`, `user_id` (FK)
- **`questions`** — `id`, `question_text` (`TEXT`), `question_type`, `explanation` (`TEXT`), `title`, `problem_statement` (`TEXT`), `constraints` (`TEXT`), `input_format` (`TEXT`), `output_format` (`TEXT`), `assessment_id` (FK)
- **`question_options`** — `id`, `option_text`, `correct`, `question_id` (FK)
- **`coding_sample_cases`** — `id`, `input` (`TEXT`), `output` (`TEXT`), `question_id` (FK)

---

## Getting Started

### Prerequisites
- Java 21 & Maven 3.9+
- Node.js 20+ & npm
- MySQL 8 (create database `ai_assessment_db`)
- *At least one AI backend:*
  - **Recommended:** Free **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey)
  - **Optional (Offline):** [Ollama](https://ollama.com/) with `ollama pull qwen2.5:3b-instruct`

### 1. Configure Environment Variables (Backend)
All secrets are loaded from environment variables (see [`ai-assessment-generator/.env.example`](ai-assessment-generator/.env.example)). **Never commit secrets to Git.**

In PowerShell (Windows):
```powershell
setx DB_USERNAME "root"
setx DB_PASSWORD "your_mysql_password"

# Generate a secure random 32-byte Base64 JWT secret
$bytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
setx JWT_SECRET ([Convert]::ToBase64String($bytes))

# Optional: enables fast, high-accuracy Gemini Flash (auto fallback to Ollama if unset)
setx AI_PROVIDER "auto"
setx GEMINI_API_KEY "your_gemini_api_key"
setx GEMINI_MODEL "gemini-flash-latest"
```
> Reopen your terminal after running `setx` so the new environment variables take effect.

### 2. Run the Backend
```powershell
cd ai-assessment-generator
mvn spring-boot:run
```
Runs at `http://localhost:8080`.

### 3. Run the Frontend
```powershell
cd frontend
npm install
npm run dev
```
Runs at `http://localhost:5173/`.

### 4. Run Unit Tests
```powershell
cd ai-assessment-generator
mvn test -Dtest=McqQualityValidatorTest
```

---

## Key REST API Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a new user (`USER` role) |
| `POST` | `/api/auth/login` | Public | Authenticate and return a signed JWT |
| `GET` | `/api/assessments/ai-status` | User | Active AI engine (`gemini` or `ollama`) |
| `POST` | `/api/assessments/generate-mcq` | User | Generate & validate MCQs |
| `POST` | `/api/assessments/generate-coding` | User | Generate coding problems with sample cases |
| `POST` | `/api/assessments/save` | User | Save a reviewed assessment |
| `GET` | `/api/assessments` | User | List assessments owned by the logged-in user |
| `GET` / `PUT` / `DELETE` | `/api/assessments/{id}` | User | View, update, or delete own assessment |
| `GET` | `/api/assessments/stats/summary` | User | User dashboard summary metrics |
| `GET` / `PUT` | `/api/profile`, `/update`, `/change-password` | User | Manage own profile and password |
| `GET` | `/api/admin/dashboard/stats` | Admin | Platform-wide dashboard metrics |
| `GET` / `PUT` / `DELETE` | `/api/admin/users/**` | Admin | List, inspect, change role, or delete users |
| `GET` / `DELETE` | `/api/admin/assessments/**` | Admin | View all assessments or delete any assessment |

---

## Project Structure

```text
ai-assessment-generator/
├── ai-assessment-generator/     # Spring Boot 4 backend (Java 21)
│   ├── src/main/java/.../
│   │   ├── config/              # SecurityConfig (JWT + CORS + RBAC)
│   │   ├── controller/          # Auth, Assessment, Coding, Profile, Admin
│   │   ├── dto/                 # Request & response DTOs
│   │   ├── entity/              # JPA entities
│   │   ├── exception/           # GlobalExceptionHandler & custom exceptions
│   │   ├── repository/          # Spring Data JPA repositories
│   │   ├── security/            # JwtService & JwtAuthenticationFilter
│   │   └── service/             # LlmClientService, AI generators, validator, CRUD
│   ├── src/main/resources/
│   │   └── application.properties
│   └── src/test/java/           # Unit & context tests
├── frontend/                    # React 19 + Vite 8 app
│   └── src/                     # Dashboard, Generators, My Assessments, Admin, Export
└── README.md
```

---

## Documentation
Full technical documentation (requirements, architecture & sequence diagrams, API payloads, AI pipeline, frontend module map, and troubleshooting) is available in **[docs/DOCUMENTATION.md](docs/DOCUMENTATION.md)**.

---

## Future Improvements
- Add **PostgreSQL** profile and **Flyway** database migrations
- Optimize `getAllAssessments()` with `@EntityGraph` / `JOIN FETCH` to eliminate N+1 queries
- Add candidate test-taking mode (timer, auto-grading, score history)
- Add **Docker Compose** for one-command deployment
- Add per-user rate limiting on AI generation endpoints
