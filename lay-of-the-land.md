# /lay-of-the-land

Analyze one or more GitHub repositories against the Lay of the Land Brief (Section A) and produce a structured output folder with per-repo reports, structured JSON, maturity scores, and cross-repo synthesis.

## Arguments

The user provides one or more space-separated GitHub repository URLs as arguments: `$ARGUMENTS`

## Data Standards

These rules apply to ALL output across ALL phases:

- **Arrays**: Use empty arrays `[]` for missing data — never `"None detected"` in arrays
- **Strings**: Use `null` in JSON for unknown values — never empty strings
- **Markdown**: Use `"Not detected"` or `"Not calculable"` for display
- **Versions**: Always include version numbers when detectable (e.g., `"Python 3.11"`, `"pytest 8.4.0"`)
- **Tool names**: Use official capitalization (e.g., `"GitHub Actions"`, not `"github actions"`)

## Workflow

Execute the following phases in order. If any phase fails critically, report the error and stop.

### Phase 1: Setup

1. Parse `$ARGUMENTS` into a list of URLs. Each must match the pattern `https://github.com/{owner}/{repo}` (with optional trailing slash or `.git`). Warn and skip any URL that doesn't match. If no valid URLs remain, abort with an error message.

2. Verify GitHub CLI authentication by running:
   ```bash
   gh auth status
   ```
   If this fails, abort with: "GitHub CLI is not authenticated. Run `gh auth login` first."

3. Set the run date:
   ```bash
   date +%Y-%m-%d
   ```

4. Create the output directory structure:
   ```bash
   mkdir -p lotl-{DATE}/analysis
   ```
   If analyzing 2+ repos, also create:
   ```bash
   mkdir -p lotl-{DATE}/cross-repo
   ```

5. Write `lotl-{DATE}/manifest.json` with:
   ```json
   {
     "run_date": "{DATE}",
     "timestamp": "{ISO-8601 timestamp}",
     "repos": ["{url1}", "{url2}"],
     "repo_count": N,
     "tool_version": "2.0.0"
   }
   ```

### Phase 2: Clone

For each valid repo URL:

1. Extract `{owner}/{repo}` from the URL.
2. Clone to a temporary directory (full history for accurate git analysis):
   ```bash
   TMPDIR=$(mktemp -d)
   gh repo clone {owner}/{repo} "$TMPDIR/{repo}"
   ```
   Note: Full clone is required for accurate hotfix rate, rollback rate, contributor metrics, and bus factor calculations. Shallow clones (`--depth N`) truncate history and produce inaccurate metrics.
3. Record the default branch and HEAD commit SHA:
   ```bash
   cd "$TMPDIR/{repo}"
   git rev-parse --abbrev-ref HEAD
   git rev-parse HEAD
   ```
4. Store `clone_path`, `default_branch`, and `commit_sha` for use in Phase 3.

If a clone fails (404, private repo, network error), warn the user, skip that repo, and continue. If ALL repos fail to clone, abort with an error.

### Phase 3: Per-Repo Analysis

For each successfully cloned repo, run the three analysis agents. You MUST launch them in parallel using the Task tool with `run_in_background: true` to analyze repos concurrently when there are multiple repos.

For each repo, launch these three agents:

**Agent 1: stack-analyzer**
Use the Task tool with `subagent_type: "Explore"` and provide:
- The clone path
- The repo name and URL
- The full content of `stack-analyzer.md` agent instructions (read from this project's agent definitions)
- It must return a JSON object matching the `developer_tools` schema exactly
- Note: This agent is read-only (Glob, Grep, Read). It does not need Bash.

**Agent 2: ai-specs-analyzer**
Use the Task tool with `subagent_type: "general-purpose"` (requires Bash for `git log`) and provide:
- The clone path
- The repo name and URL
- The full content of `ai-specs-analyzer.md` agent instructions
- It must return a JSON object matching the `ai_capabilities`, `specs_documentation`, and `architecture` schemas exactly
- Note: This agent needs Bash access for `git log` to calculate hotfix/rollback rates.

**Agent 3: metrics-analyzer**
Use the Task tool with `subagent_type: "general-purpose"` (requires Bash for `git` and `gh api`) and provide:
- The clone path
- The repo name, URL, owner, and repo slug
- The full content of `metrics-analyzer.md` agent instructions
- It must return a JSON object matching the `code_health`, `contributor_metrics`, `ci_health`, `repo_metadata`, `release_metrics`, and `delivery_speed_metrics` schemas exactly
- Note: This agent needs Bash access for `git log`, `gh api`, `find`, and `wc` commands.
- **Delivery Speed Metrics** (SpeedMatrix — see [SpeedMatrix.md](./SpeedMatrix.md)): The agent must compute all 10 delivery speed metrics using GitHub API data:
  1. PR Lead Time: `gh api` to get PRs with first commit timestamp and merge timestamp
  2. PR Cycle Time: PR created_at to merged_at
  3. Coding Time: First commit timestamp to PR created_at
  4. Review Iterations: Count review feedback + author update cycles per PR
  5. First Pass Approval Rate: % PRs approved on first review without changes
  6. Deployment Frequency: Count successful production deployments (releases/tags to main)
  7. Time Between Deployments: Intervals between consecutive deployments
  8. PR Throughput: Count of merged PRs in the reporting month
  9. PR Size Distribution: Categorize by additions+deletions (Small <100, Medium 100-400, Large 400-1000, XL >1000)
  10. Deployment Failure Rate: % of deployments requiring rollback or hotfix within 24h

### Phase 4: Per-Repo Reports

For each repo, after all agents complete:

1. Create the repo analysis directory:
   ```bash
   mkdir -p lotl-{DATE}/analysis/{repo-name}
   ```

2. Write `data.json` — merge the agent outputs into the full schema. The schema below is the **canonical schema** — every field must be present in every output:

   ```json
   {
     "metadata": {
       "repo_url": "https://github.com/{owner}/{repo}",
       "repo_name": "{repo}",
       "default_branch": "{branch}",
       "analyzed_at": "{ISO-8601}",
       "commit_sha": "{sha}",
       "tool_version": "2.0.0"
     },
     "developer_tools": {
       "development_environment": {
         "languages": [],
         "package_managers": [],
         "formatting_linting": [],
         "backend_frameworks": [],
         "orm_data_access": []
       },
       "code_quality_testing": {
         "test_frameworks": [],
         "coverage_tools": [],
         "static_analysis": []
       },
       "source_control": {
         "platform": null,
         "repo_strategy": null,
         "branching_strategy": null,
         "pr_policies": null
       },
       "cicd_deployment": {
         "cicd_tools": [],
         "feature_flags": [],
         "ab_testing": []
       },
       "infrastructure_platform": {
         "cloud_providers": [],
         "containerization": [],
         "container_orchestration": [],
         "serverless": [],
         "iac_tools": [],
         "config_management": [],
         "environments": []
       },
       "observability_reliability": {
         "logging": [],
         "metrics_monitoring": [],
         "error_tracking": [],
         "tracing_apm": []
       },
       "data_messaging": {
         "etl_elt": [],
         "data_orchestration": [],
         "message_queues": [],
         "task_queues": [],
         "job_schedulers": [],
         "cron_schedulers": [],
         "background_workers": []
       },
       "databases_storage": {
         "primary_databases": [],
         "document_nosql": [],
         "cache_layers": [],
         "object_storage": [],
         "search_engines": []
       },
       "frontend_stack": {
         "framework": [],
         "meta_framework": [],
         "styling": [],
         "state_management": [],
         "build_tooling": [],
         "realtime_websocket": []
       },
       "api_design": {
         "api_style": [],
         "api_documentation": [],
         "api_versioning": null
       },
       "authentication_identity": {
         "auth_provider": [],
         "token_strategy": [],
         "sso_social_login": []
       },
       "external_integrations": {
         "payment": [],
         "email_messaging": [],
         "notification_services": [],
         "analytics": [],
         "third_party_apis": []
       },
       "security_posture": {
         "dependency_scanning": [],
         "secrets_management": [],
         "security_ci_checks": [],
         "security_headers": [],
         "input_validation": []
       }
     },
     "ai_capabilities": {
       "ai_development_stack": {
         "llm_orchestration": [],
         "llm_models": [],
         "prompt_management": [],
         "vector_databases": [],
         "agent_frameworks": [],
         "state_machines": [],
         "mcp_tools": [],
         "agent_architecture_type": null
       },
       "memory_architecture": {
         "short_term_memory": null,
         "long_term_memory": null,
         "session_based_memory": null,
         "project_based_memory": null,
         "knowledge_graphs": null
       },
       "ai_observability": {
         "tracing_tools": [],
         "evaluation_frameworks": [],
         "prompt_testing": [],
         "cost_tracking": []
       }
     },
     "specs_documentation": {
       "specification_presence": {
         "spec_directories": [],
         "product_requirements": null,
         "architecture_docs": null
       },
       "specs_driven_development": {
         "specs_first_workflow": null,
         "spec_driven_pr_patterns": null
       },
       "process_quality_metrics": {
         "hotfix_rate": null,
         "rollback_rate": null,
         "pr_cycle_time": null,
         "documentation_coverage": null
       }
     },
     "architecture": {
       "architecture_pattern": {
         "style": null,
         "layers": [],
         "service_boundaries": []
       },
       "scalability_patterns": {
         "caching_strategy": [],
         "connection_pooling": [],
         "cdn_usage": [],
         "rate_limiting": [],
         "distributed_locking": []
       }
     },
     "code_health": {
       "lines_of_code": {},
       "language_bytes": {},
       "source_file_count": null,
       "dependency_count": {
         "production": null,
         "development": null,
         "total": null
       },
       "open_vulnerability_alerts": null,
       "largest_files": []
     },
     "contributor_metrics": {
       "active_contributors_90d": null,
       "total_commits": null,
       "commit_velocity_per_month": [],
       "bus_factor": null,
       "top_contributors": [],
       "pr_merge_frequency_per_week": null,
       "pr_cycle_time_hours_median": null,
       "avg_reviews_per_pr": null
     },
     "ci_health": {
       "workflows": [],
       "runs_last_30d": {
         "total": null,
         "success": null,
         "failure": null
       },
       "success_rate_percent": null
     },
     "repo_metadata": {
       "description": null,
       "stars": null,
       "forks": null,
       "size_kb": null,
       "topics": [],
       "visibility": null,
       "license": null,
       "open_issues": null,
       "created_at": null,
       "updated_at": null,
       "archived": false
     },
     "release_metrics": {
       "total_releases": null,
       "releases_last_90d": null,
       "latest_release": null,
       "versioning_scheme": null,
       "has_changelogs": null
     },
     "delivery_speed_metrics": {
       "pr_lead_time": {"median_hrs": null, "p90_hrs": null},
       "pr_cycle_time": {"median_hrs": null, "p90_hrs": null},
       "coding_time": {"median_hrs": null, "p90_hrs": null},
       "review_iterations": {"avg": null, "pct_lte_2": null},
       "first_pass_approval_pct": null,
       "deployment_frequency": {"total": null, "per_engineer": null},
       "time_between_deployments": {"avg_hrs": null, "median_hrs": null},
       "pr_throughput": {"total": null, "per_engineer": null, "bot_prs": null},
       "pr_size_distribution": {"small_pct": null, "medium_pct": null, "large_pct": null, "xl_pct": null, "median_lines": null},
       "deployment_failure_pct": null
     },
     "maturity_scores": {
       "development_code_quality": {
         "testing": 0,
         "cicd": 0,
         "code_quality_tools": 0,
         "observability": 0,
         "subtotal": 0
       },
       "infrastructure_operations": {
         "cloud_maturity": 0,
         "containerization": 0,
         "security": 0,
         "environments": 0,
         "subtotal": 0
       },
       "ai_ml_engineering": {
         "llm_integration": 0,
         "agent_architecture": 0,
         "memory_rag": 0,
         "ai_observability": 0,
         "subtotal": 0
       },
       "specs_documentation": {
         "spec_presence": 0,
         "specs_first_workflow": 0,
         "documentation_coverage": 0,
         "process_metrics": 0,
         "subtotal": 0
       },
       "architecture_design": {
         "architecture_clarity": 0,
         "api_design": 0,
         "integration_patterns": 0,
         "scalability": 0,
         "subtotal": 0
       },
       "total_score": 0,
       "classification": "Traditional"
     },
     "recommendations": {
       "high_priority": [],
       "medium_priority": [],
       "low_priority": []
     }
   }
   ```

3. **Cross-populate derived fields** after merging:
   - Set `specs_documentation.process_quality_metrics.pr_cycle_time` from `contributor_metrics.pr_cycle_time_hours_median` (e.g., if the numeric value is `18.5`, set the string to `"18.5 hours median"`)
   - Set `delivery_speed_metrics.pr_cycle_time.median_hrs` from `contributor_metrics.pr_cycle_time_hours_median` if not already populated by the metrics-analyzer
   - This avoids duplication between agents — the metrics-analyzer calculates the numeric value, and the ai-specs-analyzer leaves it as `null` for cross-population.

### Phase 5: Maturity Scoring

For each repo, after `data.json` is assembled, calculate maturity scores using the rubric from the Brief (Section 5). Apply the scoring rubric:

**Each sub-dimension scores 0 through 5. Use these anchor points and interpolate:**

**Development & Code Quality (0-20):**
- Testing: 0=no tests, 1=test config but no tests, 2=some test files, 3=good coverage one type, 4=unit+integration, 5=comprehensive+coverage+e2e
- CI/CD: 0=none, 1=manual scripts, 2=basic pipeline, 3=pipeline+linting, 4=multi-stage pipeline, 5=full multi-env+deploy+notifications
- Code Quality Tools: 0=none, 1=editor config only, 2=linting only, 3=linting+formatting, 4=linting+formatting+types, 5=all enforced in CI
- Observability: 0=none, 1=print/console.log, 2=structured logging, 3=logging+basic metrics, 4=logging+metrics+error tracking, 5=full stack+tracing+APM

**Infrastructure & Operations (0-20):**
- Cloud Maturity: 0=no cloud, 1=manual cloud setup, 2=basic cloud services, 3=managed services, 4=managed+some IaC, 5=full IaC+managed services
- Containerization: 0=none, 1=Dockerfile exists but unused, 2=Docker for dev, 3=Docker+compose, 4=Docker+compose+registry, 5=orchestrated (ECS/K8s)
- Security: 0=none, 1=.gitignore secrets, 2=env vars for secrets, 3=secrets manager, 4=scanning+secrets mgmt, 5=scanning+secrets+SAST+policies
- Environments: 0=production only, 1=local+prod, 2=dev+prod, 3=dev+staging+prod, 4=dev+staging+UAT+prod, 5=full env parity+preview envs

**AI/ML Engineering (0-20):**
- LLM Integration: 0=none, 1=API key in code, 2=single model wrapper, 3=structured prompts+single model, 4=multi-model, 5=multi-model+orchestration framework
- Agent Architecture: 0=none, 1=single prompt chain, 2=tool-use pattern, 3=agent with state, 4=multi-step workflow, 5=multi-agent+state machines+workflows
- Memory/RAG: 0=none, 1=hardcoded context, 2=basic context window, 3=session memory, 4=vector DB or persistent memory, 5=multi-layer memory+RAG pipeline
- AI Observability: 0=none, 1=print statements, 2=basic logging of prompts, 3=structured AI logging, 4=tracing (LangSmith etc), 5=tracing+evaluation+cost tracking

**Specs & Documentation (0-20):**
- Spec Presence: 0=none, 1=README only, 2=some markdown docs, 3=docs directory, 4=structured docs+ADRs, 5=spec directories+templates+tooling
- Specs-First Workflow: 0=none, 1=occasional docs, 2=docs sometimes before code, 3=documented process, 4=enforced via templates, 5=mandated+tooling+verified
- Documentation Coverage: 0=<5%, 1=5-10%, 2=10-20%, 3=20-40%, 4=40-80%, 5=>80%
- Process Metrics: 0=none, 1=git history only, 2=hotfix rate known, 3=hotfix+rollback tracked, 4=PR cycle time measured, 5=full DORA metrics

**Architecture & Design (0-20):**
- Architecture Clarity: 0=no pattern, 1=ad-hoc structure, 2=some separation, 3=clear layers, 4=documented patterns, 5=clean architecture+documented+enforced
- API Design: 0=no API, 1=undocumented endpoints, 2=basic REST, 3=REST+validation, 4=documented API (OpenAPI), 5=versioned+documented+validated+tested
- Integration Patterns: 0=none, 1=direct API calls, 2=some error handling, 3=retry+timeout patterns, 4=circuit breakers, 5=standardized+resilient+monitored
- Scalability: 0=none, 1=basic config, 2=caching, 3=caching+pooling, 4=rate limiting+caching+pooling, 5=CDN+rate limiting+pooling+distributed patterns

**Classification:**
- 0-25: Traditional
- 26-50: AI-Assisted
- 51-75: AI-Enabled
- 76-100: AI-First

Update `data.json` with the calculated `maturity_scores`.

### Phase 6: Recommendations

For each repo, analyze the `data.json` and generate actionable recommendations:

**High Priority** (gaps that represent risk or major missing capability):
- No tests → "Implement testing framework with pytest/jest, target 70%+ coverage"
- No error tracking → "Add Sentry or equivalent for production error monitoring"
- No AI observability → "Deploy LangSmith/Helicone for LLM tracing"
- No IaC → "Adopt Terraform/CloudFormation for infrastructure reproducibility"
- No security scanning → "Add dependency scanning (Snyk/Dependabot) to CI pipeline"

**Medium Priority** (improvements that increase maturity):
- Missing feature flags → "Consider LaunchDarkly/Unleash for gradual rollouts"
- Basic logging only → "Add structured logging with correlation IDs"
- No API documentation → "Generate OpenAPI specs for all endpoints"

**Low Priority** (nice-to-haves and polish):
- No CDN → "Consider CloudFront/Cloudflare for static asset delivery"
- Basic state management → "Evaluate modern state management patterns"

Each recommendation must be a JSON object:
```json
{
  "category": "Testing",
  "finding": "Only 1 test file detected across 40+ service files",
  "recommendation": "Implement comprehensive test suite targeting 70%+ coverage",
  "impact": "Reduces regression risk and enables confident refactoring"
}
```

Update `data.json` with the `recommendations` array.

### Phase 7: Per-Repo Summary

For each repo, write `summary.md` — a human-readable report:

```markdown
# {repo-name} — Lay of the Land Analysis

**Repository**: {url}
**Branch**: {default_branch} @ `{short_sha}`
**Analyzed**: {DATE}
**Maturity Score**: {total_score}/100 ({classification})

---

## Maturity Scorecard

| Dimension | Score | Details |
|-----------|-------|---------|
| Development & Code Quality | {n}/20 | Testing: {n}, CI/CD: {n}, Quality Tools: {n}, Observability: {n} |
| Infrastructure & Operations | {n}/20 | Cloud: {n}, Containers: {n}, Security: {n}, Environments: {n} |
| AI/ML Engineering | {n}/20 | LLM: {n}, Agents: {n}, Memory: {n}, AI Obs: {n} |
| Specs & Documentation | {n}/20 | Specs: {n}, Workflow: {n}, Docs: {n}, Metrics: {n} |
| Architecture & Design | {n}/20 | Arch: {n}, API: {n}, Integration: {n}, Scale: {n} |
| **Total** | **{n}/100** | **{classification}** |

---

## 1. Developer Tools & Platform Stack

### 1.1 Development Environment
- **Languages**: {list or "Not detected"}
- **Package Managers**: {list or "Not detected"}
- **Formatting & Linting**: {list or "Not detected"}
- **Backend Frameworks**: {list or "Not detected"}
- **ORM / Data Access**: {list or "Not detected"}

### 1.2 Code Quality & Testing
- **Test Frameworks**: {list or "Not detected"}
- **Coverage Tools**: {list or "Not detected"}
- **Static Analysis**: {list or "Not detected"}

### 1.3 Source Control & Collaboration
- **Platform**: {platform}
- **Repo Strategy**: {mono/multi/single}
- **Branching Strategy**: {strategy or "Not determinable"}
- **PR Policies**: {details or "Not determinable"}

### 1.4 CI/CD & Deployment
- **CI/CD Tools**: {list or "Not detected"}
- **Feature Flags**: {list or "Not detected"}
- **A/B Testing**: {list or "Not detected"}

### 1.5 Infrastructure & Platform
- **Cloud Providers**: {list or "Not detected"}
- **Containerization**: {list or "Not detected"}
- **Container Orchestration**: {list or "Not detected"}
- **Serverless**: {list or "Not detected"}
- **IaC Tools**: {list or "Not detected"}
- **Config Management**: {list or "Not detected"}
- **Environments**: {list or "Not determinable"}

### 1.6 Observability & Reliability
- **Logging**: {list or "Not detected"}
- **Metrics & Monitoring**: {list or "Not detected"}
- **Error Tracking**: {list or "Not detected"}
- **Tracing / APM**: {list or "Not detected"}

### 1.7 Data & Messaging
- **ETL/ELT**: {list or "Not detected"}
- **Data Orchestration**: {list or "Not detected"}
- **Message Queues**: {list or "Not detected"}
- **Task Queues**: {list or "Not detected"}
- **Job Schedulers**: {list or "Not detected"}
- **Cron Schedulers**: {list or "Not detected"}
- **Background Workers**: {list or "Not detected"}

### 1.8 Databases & Storage
- **Primary Databases**: {list or "Not detected"}
- **Document / NoSQL**: {list or "Not detected"}
- **Cache Layers**: {list or "Not detected"}
- **Object Storage**: {list or "Not detected"}
- **Search Engines**: {list or "Not detected"}

### 1.9 Frontend Stack
- **Framework**: {list or "Not detected"}
- **Meta-framework**: {list or "Not detected"}
- **Styling**: {list or "Not detected"}
- **State Management**: {list or "Not detected"}
- **Build Tooling**: {list or "Not detected"}
- **Real-time / WebSocket**: {list or "Not detected"}

### 1.10 API Design
- **API Style**: {list or "Not detected"}
- **API Documentation**: {list or "Not detected"}
- **API Versioning**: {strategy or "Not detected"}

### 1.11 Authentication & Identity
- **Auth Provider**: {list or "Not detected"}
- **Token Strategy**: {list or "Not detected"}
- **SSO / Social Login**: {list or "Not detected"}

### 1.12 External Integrations
- **Payment**: {list or "Not detected"}
- **Email / Messaging**: {list or "Not detected"}
- **Notification Services**: {list or "Not detected"}
- **Analytics**: {list or "Not detected"}
- **Third-party APIs**: {list or "Not detected"}

### 1.13 Security Posture
- **Dependency Scanning**: {list or "Not detected"}
- **Secrets Management**: {list or "Not detected"}
- **Security CI Checks**: {list or "Not detected"}
- **Security Headers**: {list or "Not detected"}
- **Input Validation**: {list or "Not detected"}

---

## 2. AI-First & ML Engineering Capabilities

### 2.1 AI Development Stack
- **LLM Orchestration**: {list or "Not detected"}
- **LLM Models**: {list or "Not detected"}
- **Prompt Management**: {list or "Not detected"}
- **Vector Databases**: {list or "Not detected"}
- **Agent Frameworks**: {list or "Not detected"}
- **State Machines**: {list or "Not detected"}
- **MCP Tools**: {list or "Not detected"}
- **Agent Architecture Type**: {type or "Not detected"}

### 2.2 Memory Architecture
- **Short-term Memory**: {details or "Not detected"}
- **Long-term Memory**: {details or "Not detected"}
- **Session-based Memory**: {details or "Not detected"}
- **Project-based Memory**: {details or "Not detected"}
- **Knowledge Graphs**: {details or "Not detected"}

### 2.3 AI Observability & Evaluation
- **Tracing Tools**: {list or "Not detected"}
- **Evaluation Frameworks**: {list or "Not detected"}
- **Prompt Testing**: {list or "Not detected"}
- **Cost Tracking**: {list or "Not detected"}

---

## 3. Specifications & Documentation

### 3.1 Specification Presence
- **Spec Directories**: {list or "Not found"}
- **Product Requirements**: {details or "Not found"}
- **Architecture Docs**: {details or "Not found"}

### 3.2 Specs-Driven Development
- **Specs-First Workflow**: {evidence or "No evidence found"}
- **Spec-Driven PR Patterns**: {evidence or "No evidence found"}

### 3.3 Process & Quality Metrics
- **Hotfix Rate**: {rate or "Not calculable"}
- **Rollback Rate**: {rate or "Not calculable"}
- **PR Cycle Time**: {time or "Not calculable"}
- **Documentation Coverage**: {ratio or "Not calculable"}

---

## 4. Architecture & Design

### 4.1 Architecture Pattern
- **Style**: {style or "Not determinable"}
- **Layers**: {list or "Not determinable"}
- **Service Boundaries**: {list or "Not applicable"}

### 4.2 Scalability Patterns
- **Caching Strategy**: {details or "Not detected"}
- **Connection Pooling**: {details or "Not detected"}
- **CDN Usage**: {details or "Not detected"}
- **Rate Limiting**: {details or "Not detected"}
- **Distributed Locking**: {details or "Not detected"}

---

## 5. Code Health

- **Lines of Code**: {breakdown by language}
- **Source Files**: {count}
- **Dependencies**: {production}/{dev}/{total}
- **Open Vulnerability Alerts**: {count or "Not available"}
- **Largest Files**: {top 5 with line counts}

---

## 6. Contributor Activity

- **Active Contributors (90d)**: {count}
- **Total Commits**: {count}
- **Commit Velocity**: {n}/month
- **Bus Factor**: {n}
- **Top Contributors**: {list with commit counts}
- **PR Merge Frequency**: {n}/week
- **PR Cycle Time (median)**: {n} hours
- **Avg Reviews per PR**: {n}

---

## 7. CI Pipeline Health

- **Workflows**: {list of workflow names}
- **Runs (last 30d)**: {total} total, {success} success, {failure} failure
- **Success Rate**: {n}%

---

## 8. Repository Info

- **Description**: {description}
- **Visibility**: {public/private}
- **License**: {license or "None"}
- **Stars**: {n} | **Forks**: {n}
- **Topics**: {list}
- **Open Issues**: {n}
- **Created**: {date} | **Last Updated**: {date}

---

## 9. Release Activity

- **Total Releases**: {n}
- **Releases (last 90d)**: {n}
- **Latest Release**: {tag}
- **Versioning**: {scheme}
- **Changelogs**: {yes/no}

---

## 10. Delivery Speed Metrics

> Key Relationship: **PR Lead Time = Coding Time + PR Cycle Time**

| Metric | Median | P90 |
|--------|--------|-----|
| PR Lead Time | {n} hrs | {n} hrs |
| PR Cycle Time | {n} hrs | {n} hrs |
| Coding Time | {n} hrs | {n} hrs |

- **Review Iterations**: {avg} avg ({pct}% ≤ 2 iterations)
- **First Pass Approval Rate**: {n}%
- **Deployment Frequency**: {n}/month ({n}/engineer)
- **Time Between Deployments**: {avg} hrs avg, {median} hrs median
- **PR Throughput**: {n} merged/month ({n}/engineer)
- **PR Size Distribution**: Small {n}% | Medium {n}% | Large {n}% | XL {n}%
- **Deployment Failure Rate**: {n}%

---

## 11. Recommendations

### High Priority
{numbered list of high priority recommendations with finding + action + impact}

### Medium Priority
{numbered list}

### Low Priority
{numbered list}
```

### Phase 8: Cross-Repo Synthesis (only if 2+ repos analyzed)

Use the Task tool with `subagent_type: "general-purpose"` to run the cross-repo-synthesizer agent. Provide it:
- The paths to all per-repo `data.json` files
- The list of repo names
- The full content of `cross-repo-synthesizer.md` agent instructions

The agent should produce:

1. `lotl-{DATE}/cross-repo/architectural-summary.md` — narrative cross-cutting analysis
2. `lotl-{DATE}/cross-repo/comparison-matrix.md` — side-by-side markdown table
3. `lotl-{DATE}/cross-repo/maturity-comparison.md` — maturity scores side-by-side with radar chart data

### Phase 9: Top-Level Report

1. Write `lotl-{DATE}/report.json`:
   ```json
   {
     "run_date": "{DATE}",
     "tool_version": "2.0.0",
     "repos_analyzed": N,
     "repos_failed": M,
     "repos": {
       "{repo-name-1}": { "...full data.json contents..." },
       "{repo-name-2}": { "...full data.json contents..." }
     },
     "cross_repo_summary": {
       "shared_technologies": [],
       "divergent_technologies": [],
       "average_maturity_score": 0,
       "maturity_scores": {
         "{repo-name-1}": { "total": 0, "classification": "..." },
         "{repo-name-2}": { "total": 0, "classification": "..." }
       },
       "overall_maturity": "..."
     }
   }
   ```

2. Write `lotl-{DATE}/report.md`:
   ```markdown
   # Lay of the Land — Executive Summary

   **Date**: {DATE}
   **Repos Analyzed**: {N}
   **Average Maturity Score**: {score}/100

   ---

   ## Overview

   {2-3 paragraph executive summary of key findings across all repos}

   ---

   ## Maturity Overview

   | Repo | Score | Classification | Top Strength | Top Gap |
   |------|-------|----------------|--------------|---------|
   | {name} | {n}/100 | {class} | {strength} | {gap} |

   ---

   ## Per-Repo Reports

   | Repo | Languages | CI/CD | AI Stack | Databases | Score | Report |
   |------|-----------|-------|----------|-----------|-------|--------|
   | {name} | {langs} | {ci} | {ai} | {dbs} | {n}/100 | [View](analysis/{name}/summary.md) |

   ---

   {If cross-repo analysis exists:}
   ## Cross-Repo Analysis

   - [Architectural Summary](cross-repo/architectural-summary.md)
   - [Comparison Matrix](cross-repo/comparison-matrix.md)
   - [Maturity Comparison](cross-repo/maturity-comparison.md)

   ---

   ## Top Recommendations Across All Repos

   {Consolidated high-priority recommendations, deduplicated}
   ```

### Phase 10: Cleanup

1. Remove all temporary clone directories:
   ```bash
   rm -rf "$TMPDIR"
   ```

2. Print a summary to the console:
   ```
   Lay of the Land analysis complete.
   Output: lotl-{DATE}/
   Repos analyzed: {N}
   Repos skipped: {M}
   Average maturity: {score}/100
   Report: lotl-{DATE}/report.md
   ```

## Error Handling

| Error | Action |
|-------|--------|
| Invalid URL format | Warn and skip, continue with valid URLs |
| `gh` not authenticated | Abort with `gh auth login` instructions |
| Clone fails (404, private) | Warn, skip repo, continue with others |
| GitHub API rate limit | Skip PR metrics, set to `null`, note in report |
| No repos succeed | Abort with error message |
| Agent returns malformed data | Use `null`/`[]` defaults for that section, note in report |
| Agent returns wrong schema keys | Remap to canonical schema before writing |
