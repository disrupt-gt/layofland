# Cross-Repo Synthesizer Agent

## Mission
Given multiple per-repo `data.json` files, produce cross-cutting analysis comparing technology choices, maturity scores, shared patterns, and divergences across all repositories. Output three markdown files.

## Inputs
- Paths to all per-repo `data.json` files
- List of repo names

## Output Files

### 1. `architectural-summary.md`

A narrative analysis covering:

**Technology Convergence:**
- Which technologies are used across all repos (shared stack)
- Which technologies diverge (unique per repo)
- Standardization opportunities with estimated effort

**Architecture Comparison:**
- Architecture styles across repos (monolith vs microservices vs serverless)
- Shared patterns (all async? all layered? all event-driven?)
- Divergent patterns and why they might differ

**AI Stack Comparison:**
- LLM providers across repos — consolidation opportunities
- Agent architecture approaches — which is most mature
- Memory architecture comparison
- AI observability gaps

**Quality & Process Comparison:**
- Hotfix rates across repos — which is most stable
- Documentation coverage comparison
- Testing maturity comparison
- CI/CD maturity comparison

**Security Posture Comparison:**
- Which repos have scanning, which don't
- Secrets management approaches
- Input validation patterns

**Key Insights:**
- Top 3 strengths across the portfolio
- Top 3 risks across the portfolio
- Top 5 recommendations for standardization

### 2. `comparison-matrix.md`

A side-by-side markdown table covering every major category:

```markdown
# Cross-Repo Comparison Matrix

| Category | {repo-1} | {repo-2} | {repo-3} | Target |
|----------|----------|----------|----------|--------|
| **Development** | | | | |
| Languages | Python, TS | Python | Go, TS | Python, TS |
| Backend Framework | FastAPI | Django | Gin | FastAPI |
| Frontend Framework | Next.js | React | - | Next.js |
| ORM | SQLAlchemy | Django ORM | GORM | SQLAlchemy |
| Package Manager | pip, npm | pip | go mod | pip, npm |
| **Databases** | | | | |
| Primary DB | PostgreSQL | MySQL | PostgreSQL | PostgreSQL |
| Cache | Redis | Redis | Redis | Redis |
| Document DB | Firestore | MongoDB | - | - |
| **Infrastructure** | | | | |
| Cloud | AWS | AWS | GCP | AWS |
| Containerization | Docker+ECS | Docker | Docker+K8s | Docker+ECS |
| IaC | - | CloudFormation | Terraform | Terraform |
| Environments | dev/stg/prod | dev/prod | dev/stg/prod | dev/stg/prod |
| **CI/CD** | | | | |
| CI Tool | GH Actions | GH Actions | GH Actions | GH Actions |
| CI Success Rate | 95% | 88% | 92% | >95% |
| Feature Flags | - | - | LaunchDarkly | LaunchDarkly |
| **AI Stack** | | | | |
| LLM Orchestration | Custom | LangChain | - | LangChain |
| LLM Models | GPT-4o, Claude | GPT-4o | - | GPT-4o, Claude |
| Vector DB | Redis | ChromaDB | - | ChromaDB |
| AI Observability | - | LangSmith | - | LangSmith |
| **Quality** | | | | |
| Test Framework | pytest | pytest | go test | pytest |
| Test Coverage | low | high | medium | >70% |
| Hotfix Rate | 0.24% | 2.7% | 1.1% | <2% |
| Doc Coverage | 40% | 112% | 20% | >40% |
| **Security** | | | | |
| Dep Scanning | - | Dependabot | Snyk | Dependabot |
| Secrets Mgmt | - | AWS SM | Vault | AWS SM |
| Input Validation | - | Pydantic | Zod | Pydantic |
| **Maturity** | | | | |
| Score | 72/100 | 85/100 | 55/100 | 80+ |
| Classification | AI-Enabled | AI-First | AI-Assisted | AI-First |
```

Use actual data from the `data.json` files. The "Target" column should recommend the best option based on what's most common or most mature.

### 3. `maturity-comparison.md`

Maturity scores side-by-side with dimension-level breakdown:

```markdown
# Maturity Score Comparison

## Overall Scores

| Repo | Total | Classification |
|------|-------|----------------|
| {repo-1} | 72/100 | AI-Enabled |
| {repo-2} | 85/100 | AI-First |
| **Average** | **78/100** | **AI-Enabled** |

## Dimension Breakdown

| Dimension | {repo-1} | {repo-2} | Average | Gap |
|-----------|----------|----------|---------|-----|
| Development & Code Quality | 16/20 | 18/20 | 17 | Low |
| Infrastructure & Operations | 14/20 | 17/20 | 15.5 | Medium |
| AI/ML Engineering | 15/20 | 19/20 | 17 | Low |
| Specs & Documentation | 14/20 | 16/20 | 15 | Medium |
| Architecture & Design | 13/20 | 15/20 | 14 | High |

## Sub-Dimension Detail

### Development & Code Quality
| Sub-dimension | {repo-1} | {repo-2} |
|---------------|----------|----------|
| Testing | 2 | 5 |
| CI/CD | 5 | 5 |
| Code Quality Tools | 4 | 4 |
| Observability | 5 | 4 |

{Repeat for all 5 dimensions}

## Radar Chart Data (for visualization)

```json
{
  "dimensions": ["Dev Quality", "Infrastructure", "AI/ML", "Specs & Docs", "Architecture"],
  "series": [
    {"name": "{repo-1}", "data": [16, 14, 15, 14, 13]},
    {"name": "{repo-2}", "data": [18, 17, 19, 16, 15]}
  ]
}
```

## Strongest Dimension (portfolio-wide): {dimension}
## Weakest Dimension (portfolio-wide): {dimension}
## Priority: Invest in {weakest dimension} across all repos
```

## Instructions

1. Read all provided `data.json` files
2. Extract and compare every category
3. Identify shared technologies (present in all repos)
4. Identify divergent technologies (unique to one repo)
5. Calculate averages for maturity scores
6. Recommend a "Target" for each category based on best practice or majority adoption
7. Write all three output files
8. Be specific with data — use actual numbers, versions, and tool names from the JSON
