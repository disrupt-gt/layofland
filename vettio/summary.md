# vettio-arg-backend — Lay of the Land Analysis

**Repository**: https://github.com/disrupt-gt/vettio-arg-backend
**Branch**: main @ `f5c0392`
**Analyzed**: 2026-02-16

---

## 1. Developer Tools & Platform Stack

### 1.1 Development Environment
- **Languages**: Python, TypeScript, JavaScript
- **Package Managers**: pip, npm
- **Formatting & Linting**: black, isort, flake8, eslint, prettier

### 1.2 Code Quality & Testing
- **Test Frameworks**: pytest, pytest-asyncio, playwright
- **Coverage Tools**: pytest-cov, coverage.py
- **Static Analysis**: mypy, eslint, typescript

### 1.3 Source Control & Collaboration
- **Platform**: GitHub
- **Repo Strategy**: monorepo
- **Branching Strategy**: trunk-based
- **PR Policies**: CI checks required via GitHub Actions, no review requirement detected

### 1.4 CI/CD & Deployment
- **CI/CD Tools**: GitHub Actions
- **Feature Flags**: None detected
- **A/B Testing**: PostHog

### 1.5 Infrastructure & Platform
- **Cloud Providers**: AWS
- **Containerization**: Docker, Docker Compose
- **Serverless**: None detected
- **IaC Tools**: None detected
- **Config Management**: None detected
- **Environments**: development, staging, production

### 1.6 Observability & Reliability
- **Logging**: structlog
- **Metrics & Monitoring**: prometheus-client, PostHog
- **Error Tracking**: None detected

### 1.7 Data & Messaging
- **ETL/ELT**: None detected
- **Data Orchestration**: None detected
- **Message Queues**: Redis
- **Task Queues**: Celery
- **Job Schedulers**: Celery Beat
- **Cron Schedulers**: Celery Beat
- **Background Workers**: Celery

---

## 2. AI-First & ML Engineering Capabilities

### 2.1 AI Development Stack
- **LLM Orchestration**: Custom LLM Orchestrator, Jinja2 template-based prompt engine
- **LLM Models**: OpenAI GPT-4, OpenAI GPT-4o, OpenAI GPT-4o-mini, OpenAI GPT-5, OpenAI GPT-5.1, OpenAI gpt-4-turbo-preview, Anthropic Claude
- **Prompt Management**: Custom Jinja2 templates (backend/app/ai/templates/), Template caching and inheritance, Context validation, Variable extraction
- **Vector Databases**: Redis (caching layer)
- **Agent Frameworks**: Custom conversation context management, Custom state manager
- **State Machines**: Custom ConversationContext dataclass, CircuitBreakerState enum, ConversationStateManager
- **MCP Tools**: OpenAI web_search tool, Figma MCP (mentioned in package.json)
- **Agent Architecture Type**: ReAct (Reasoning and Acting) - via OpenAI structured outputs, Tool-use (OpenAI responses.parse with tools)

### 2.2 Memory Architecture
- **Short-term Memory**: Conversation buffers stored in ConversationContext with message history; session-based storage with up to 10 recent messages configurable
- **Long-term Memory**: PostgreSQL via SQLAlchemy 2.0 for conversation persistence; Firestore for document storage
- **Session-based Memory**: Redis (5.0.1) for session caching; Session claims table in PostgreSQL
- **Project-based Memory**: Firestore for user project context; PostgreSQL tables for recruiter conversation state
- **Knowledge Graphs**: None detected

---

## 3. Specifications & Documentation

### 3.1 Specification Presence
- **Spec Directories**: specs/, .specify/
- **Product Requirements**: Found in specs/ with structure: 000-xxx for existing modules (auth, conversation, intake, sourcing, ranking), 001-xxx+ for new features. Each module contains spec.md, plan.md, tasks.md. Examples: specs/000-auth/spec.md, specs/001-guest-auth/, specs/001-optimize-generate-questions/
- **Architecture Docs**: Comprehensive docs in .specify/memory/: constitution.md (project principles), ai-style.md (LLM patterns), backend-style.md (FastAPI patterns), frontend-style.md (React/Next.js patterns), development-guide.md (Docker setup). Additional architecture docs in docs/architecture/ (database_infrastructure.md, README.md)

### 3.2 Specs-Driven Development
- **Specs-First Workflow**: Evidence: Mature specs-first workflow with dedicated templates (.specify/templates/): spec-template.md, plan-template.md, tasks-template.md, quick-spec-template.md, checklist-template.md. Speckit command infrastructure in .claude/commands/speckit.*.md. README.md documents workflow: /speckit.specify → /speckit.plan → /speckit.tasks → /speckit.implement
- **Spec-Driven PR Patterns**: Evidence of spec-driven PRs in git history: commits reference features (e.g., 'Add requisition-state, company-info, and generated-questions endpoints'). PR templates exist in .claude/. Evidence of feature branches aligned with specs (001-guest-auth, 001-sequential-api, 001-optimize-generate-questions, 003-livekit-room-reconnection)

### 3.3 Process & Quality Metrics
- **Hotfix Rate**: 3 hotfix-like commits out of 1264 total commits (0.24%). Indicative hotfixes: 'Hot fixes', 'minor fix', 'completed changes'. Low hotfix rate suggests stable development process
- **Rollback Rate**: Multiple reversions detected: 'Revert' commits (Revert 'PageView Events', 'Dashboard code structure2', 'wrongly merged check'). Approximately 5 explicit reverts detected, plus merge PR reverts. Rollback rate ~0.4%
- **PR Cycle Time**: Not directly calculable from git history, but PR merge patterns show active collaboration (178 PRs referenced in recent history, multiple hotfix branches indicate tight iteration cycles)
- **Documentation Coverage**: High documentation coverage: 70+ markdown files across docs/, specs/, and .specify/ covering architecture, API, features, user guides, and migration guides. Estimated documentation-to-feature ratio: ~40% (comprehensive for core modules)
