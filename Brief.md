# Lay of the Land — Analysis Framework

**Executive Summary**

This framework provides a comprehensive methodology for tracking and analyzing engineering tools, practices, and AI adoption across portfolio ventures. The framework categorizes 150+ engineering metrics into two distinct tracking approaches:

**Automated Discovery (Section A)**: 125+ items trackable through AI-powered repository analysis
**Team Feedback (Section B)**: 25+ items requiring surveys and interviews

This dual approach enables rapid, scalable assessment of technology stacks, development practices, and AI-first engineering adoption across multiple ventures simultaneously.

---

## SECTION A: Trackable via AI Agents

## 1. Developer Tools & Platform Stack

### 1.1 Development Environment

* Development languages (with versions where detectable)
* Package & dependency managers
* Code formatting & linting tools
* Backend frameworks (FastAPI, Django, Flask, Express, NestJS, etc.)
* ORM / data access layers (SQLAlchemy, Prisma, TypeORM, Django ORM, etc.)

### 1.2 Code Quality & Testing

* Testing frameworks (unit, integration, e2e)
* Test coverage tools & coverage percentage
* Static code analysis tools

### 1.3 Source Control & Collaboration

* Repository management (GitHub, GitLab, etc.)
* Monorepo vs multi-repo strategy
* Branching strategy (trunk-based, GitFlow, etc.)
* PR policies & approvals

### 1.4 CI/CD & Deployment

* CI/CD tools & pipeline configuration
* Feature flag & release management
* A/B testing tools

### 1.5 Infrastructure & Platform

* Cloud providers & services (list specific services used)
* Containerization tools
* Container orchestration (ECS, Kubernetes, etc.)
* Serverless frameworks
* Infrastructure as Code (IaC)
* Configuration management tools
* Environment management (dev / staging / prod)

### 1.6 Observability & Reliability

* Logging tools
* Metrics & monitoring tools
* Error tracking & alerting
* Tracing / APM tools

### 1.7 Data & Messaging

* ETL / ELT tools
* Data orchestration tools
* Message queues / event buses
* Task queues
* Job schedulers
* Cron & distributed schedulers
* Background worker orchestration

### 1.8 Databases & Storage

* Primary databases (relational)
* Document / NoSQL databases
* Cache layers
* Object storage (S3, GCS, etc.)
* Search engines (Elasticsearch, etc.)

### 1.9 Frontend Stack

* Frontend framework (React, Vue, Angular, etc.)
* Meta-framework (Next.js, Nuxt, etc.)
* Styling approach (Tailwind, styled-components, CSS Modules, etc.)
* State management (Redux, Zustand, Context, etc.)
* Build tooling (Vite, Webpack, Turbopack, etc.)
* Real-time / WebSocket (Socket.IO, WebSocket API, LiveKit, Pusher, etc.)

### 1.10 API Design

* API style (REST, GraphQL, gRPC, tRPC)
* API documentation tools (Swagger/OpenAPI, etc.)
* API versioning strategy

### 1.11 Authentication & Identity

* Auth provider (Auth0, Cognito, Clerk, Supabase Auth, custom)
* Token strategy (JWT, session, OAuth)
* SSO / social login providers

### 1.12 External Integrations & SaaS

* Payment processing (Stripe, etc.)
* Email / messaging services (SendGrid, Twilio, etc.)
* Notification services (FCM, OneSignal, Expo Push, etc.)
* Analytics platforms (Mixpanel, PostHog, Amplitude, etc.)
* Third-party APIs and services

### 1.13 Security Posture

* Dependency vulnerability scanning tools
* Secrets management (Vault, AWS Secrets Manager, etc.)
* Security-related CI checks
* Security headers / CSP configuration
* Input validation frameworks (Pydantic, Zod, Joi, etc.)

### 1.14 Code Health Metrics

* Total lines of code (by language)
* Number of source files
* Dependency count and freshness (outdated deps)
* Largest files / modules (complexity indicators)

### 1.15 Contributor & Activity Metrics

* Number of active contributors (last 90 days)
* Total commits (and commit velocity per month)
* Bus factor (contributors covering 80% of changes)
* Top contributors with commit counts

### 1.16 Delivery Speed Metrics

> **Authoritative reference**: [SpeedMatrix.md](./SpeedMatrix.md) — Delivery Speed Metrics Framework for cross-venture benchmarking.

**Key Relationship**: PR Lead Time = Coding Time + PR Cycle Time

* **PR Lead Time** — First Commit to Merge (Median & P90/month, rolling 3-month trend)
* **PR Cycle Time** — PR Creation to Merge (Median & P90/month; exclude weekends)
* **Coding Time** — First Commit to PR Creation (Median & P90/month)
* **Review Iterations** — Number of review cycles per PR (Avg & distribution/month; target: 80% ≤ 2 iterations)
* **PR Approval Rate (First Pass)** — % PRs approved on first review (Monthly %; cosmetic changes count)
* **Production Deployment Frequency** — Successful deployments/month (Total + per-engineer for cross-venture comparison)
* **Time Between Deployments** — Average interval between consecutive deployments (Avg & Median/month)
* **PR Throughput** — PRs merged/month (Total + per-engineer; track bot PRs separately)
* **PR Size Distribution** — Lines & files changed distribution (Small <100, Medium 100-400, Large 400-1000, XL >1000; target: <10% XL)
* **Deployment Failure Rate** — % deployments requiring rollback/hotfix within 24h (Monthly %)

### 1.17 CI Pipeline Health

* CI/CD workflow names and status
* CI run success/failure rate (last 30 days)
* Total CI runs

### 1.18 Repository Metadata

* Repository description and topics
* Stars, forks, size
* Visibility (public/private)
* License
* Open issue count
* Creation date and last update

### 1.19 Release Metrics

* Total releases and release frequency
* Latest release tag
* Versioning scheme (semver, date-based, etc.)
* Changelog presence

---

## 2. AI-First & ML Engineering Capabilities

### 2.1 AI Development Stack

* LLM orchestration frameworks
* LLM models (with specific model IDs)
* Prompt management tools
* Vector databases
* AI agent frameworks
* State machines & workflow engines
* MCP (Model Context Protocol) tools
* Agent architecture type (multi-agent, event-driven, Human-in-the-loop, etc.)

### 2.2 Memory Architecture

* Short-term memory
* Long-term memory
* Session-based memory
* Project-based memory
* Knowledge graphs

### 2.3 AI Observability & Evaluation

* AI tracing / observability tools (LangSmith, Helicone, etc.)
* Evaluation frameworks
* Prompt testing / golden set testing
* LLM cost tracking

---

## 3. Specifications & Documentation-Driven Development

### 3.1 Specification Presence

* Specifications directories
* Product Requirements
* Architecture Design Documents

### 3.2 Specs-Driven Development Analysis

* Specs-First Workflow
  * Git timestamp analysis: compare creation dates of .md specification files against corresponding implementation files
* Spec-Driven PR Patterns
  * PR sequence analysis: documentation-only PRs merged before feature implementation PRs; spec/* branches created before feature/* branches

### 3.3 Process & Quality Metrics (Git History Analysis)

* Hotfix Rate
  * Git analysis: count hotfix/* branches, tags containing "hotfix", emergency patch commits merged directly to main/master
* Rollback Rate
* Documentation Coverage
  * Ratio analysis: documentation files (.md, .rst, .adoc) to code files, documentation commits to total commits

> **Note**: PR Cycle Time and other delivery speed metrics have moved to §1.16 Delivery Speed Metrics. See [SpeedMatrix.md](./SpeedMatrix.md) for full definitions.

---

## 4. Architecture & Design Patterns

### 4.1 Architecture Pattern

* Overall architecture style (monolith, layered, microservices, serverless, event-driven)
* Key architectural layers and their responsibilities
* Service boundaries (if microservices)

### 4.2 Scalability Patterns

* Caching strategy
* Connection pooling
* CDN usage
* Rate limiting implementation
* Distributed locking / semaphores

---

## 5. Maturity Scoring Rubric

Each repo is scored across 5 dimensions (0-20 each) for a total maturity score of 0-100.

### 5.1 Development & Code Quality (0-20)

| Sub-dimension | 0 | 2 | 5 |
|---|---|---|---|
| Testing | No tests | Some test files | Comprehensive framework + coverage |
| CI/CD | None | Basic pipeline | Full pipeline with multi-env deploy |
| Code Quality Tools | None | Linting only | Linting + types + formatting enforced |
| Observability | None | Basic logging | Logging + metrics + error tracking |

### 5.2 Infrastructure & Operations (0-20)

| Sub-dimension | 0 | 2 | 5 |
|---|---|---|---|
| Cloud Maturity | No cloud / bare metal | Basic cloud services | IaC + managed services |
| Containerization | None | Docker only | Docker + orchestration (ECS/K8s) |
| Security | None | Basic patterns | Scanning + secrets mgmt + policies |
| Environments | Production only | Dev + Prod | Dev + Staging + Prod |

### 5.3 AI/ML Engineering (0-20)

| Sub-dimension | 0 | 2 | 5 |
|---|---|---|---|
| LLM Integration | None | Single model, basic usage | Multi-model + orchestration framework |
| Agent Architecture | None | Simple agent/tool-use | Multi-agent + state machines + workflows |
| Memory / RAG | None | Basic caching | Vector DB + multi-layer memory |
| AI Observability | None | Basic logging | Tracing + evaluation + cost tracking |

### 5.4 Specs & Documentation (0-20)

| Sub-dimension | 0 | 2 | 5 |
|---|---|---|---|
| Spec Presence | None | Some docs exist | Structured spec directories + templates |
| Specs-First Workflow | None | Occasional | Mandated process with tooling |
| Documentation Coverage | < 10% ratio | 10-40% ratio | > 40% ratio |
| Process Metrics | None tracked | Hotfix rate known | Full DORA-like metrics + SpeedMatrix delivery speed metrics |

### 5.5 Architecture & Design (0-20)

| Sub-dimension | 0 | 2 | 5 |
|---|---|---|---|
| Architecture Clarity | No clear pattern | Identifiable pattern | Documented layered/clean architecture |
| API Design | No standards | Basic REST | Documented + versioned + validated |
| Integration Patterns | Ad-hoc | Some structure | Standardized with error handling |
| Scalability | None | Basic caching | Rate limiting + pooling + CDN |

### Classification Bands

| Score | Classification |
|---|---|
| 0-25 | Traditional |
| 26-50 | AI-Assisted |
| 51-75 | AI-Enabled |
| 76-100 | AI-First |

---

# SECTION B: Requires Feedback

## 1. Developer Tools & Platform Stack

### 1.1 Development Environment

* IDEs

### 1.2 Code Quality & Testing

* Code review process (human + AI-assisted)

### 1.3 CI/CD & Deployment

* Deployment strategy (manual, automated)
* Release strategies:
  * Blue-Green
  * Canary
  * Progressive delivery

### 1.4 Visualization & Planning

* Diagramming & visualization tools
* Architecture documentation tools
* Analytics tools
* Issue & project management tools

## 2. AI Usage Across Engineering Lifecycle

* % of specs generated or assisted by AI
* % of code written with AI assistance
* % of tests generated with AI
* % of documentation generated with AI

## 3. Process & Execution Metrics

* % of engineering effort spent on:
  * Rework
  * Clarifications
  * Fixing misunderstood requirements
* % of releases causing:
  * Hotfixes
  * Rollbacks
  * Production incidents
* Availability of:
  * Architecture docs
  * Design docs
  * API contracts
* Agents for development
  * Primary agents
  * Sub-agents

---

# Execution Process

## Data Collection Strategy

* **Repository Collection & Inventory**
  * Catalog all ventures and establish comprehensive repository access for automated analysis
* **Automated Analysis Execution (Section A)**
  * Deploy `lotl-analyzer` Claude Code plugin to systematically analyze all repositories across all ventures. Plugin is shared with each venture team.
  * Output: `lotl-{DATE}/` directory with structured JSON, markdown reports, and maturity scores. Plugin auto-uploads to dashboard API.
* **Team Feedback Collection (Section B)**
  * Survey integrated into dashboard upload flow (View 10, Step 4) — replaces standalone command
  * Distribute survey to venture lead per venture
  * Use platforms: Google Forms

## Reporting and Visualization

We plan to create a dashboard that will be used to keep track of the following:

* Per-Venture Comprehensive Reports
* Technology adoption graphs
* Maturity score trends month-on-month
* Findings across all categories (change in each metric month on month chart)
* Cross-venture comparisons

## Timeline

* **Automated Analysis** will be executed every **month** and the reports will be updated after execution.
* **Team feedback** collection will be done **quarterly.**

## Data Standards

* **Missing data (arrays)**: Use empty arrays `[]` — never string placeholders
* **Missing data (strings)**: Use `null` in JSON, "Not detected" in markdown
* **Missing metrics**: Use `null` in JSON, "Not calculable" in markdown
* **Versions**: Always include version numbers when detectable (e.g., `"Python 3.11"`, `"pytest 8.4.0"`)
* **Tool names**: Use official capitalization (e.g., `"GitHub Actions"`, not `"github actions"`)
