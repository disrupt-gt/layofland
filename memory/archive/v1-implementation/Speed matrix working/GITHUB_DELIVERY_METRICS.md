# Comprehensive GitHub Delivery Speed Metrics

A complete reference for extracting quantifiable delivery speed metrics from GitHub using the `gh` CLI and GitHub REST/GraphQL APIs.

## Table of Contents
- [Lead Time / Cycle Time Metrics](#lead-time--cycle-time-metrics)
- [Deployment Frequency Metrics](#deployment-frequency-metrics)
- [PR/Code Review Velocity Metrics](#prcode-review-velocity-metrics)
- [CI/CD Pipeline Performance Metrics](#cicd-pipeline-performance-metrics)
- [Issue/Work Item Throughput Metrics](#issuework-item-throughput-metrics)
- [Change Failure Rate Metrics](#change-failure-rate-metrics)
- [Recovery Time Metrics](#recovery-time-metrics)
- [Code Churn / Rework Metrics](#code-churn--rework-metrics)
- [Release Cadence Metrics](#release-cadence-metrics)
- [Branch Management Metrics](#branch-management-metrics)

---

## Lead Time / Cycle Time Metrics

### 1. PR Lead Time (First Commit to Merge)
**What it measures**: Time from the first commit in a PR to when the PR is merged. Indicates overall code delivery speed.
**Why it matters**: Key DORA metric. Elite teams have lead times < 1 day; low performers take > 1 month.
**Unit**: Hours or days
**Extraction**:
```bash
# Get PR with timestamps (REST)
gh api repos/{owner}/{repo}/pulls/{pr_number} --jq '{
  created_at,
  merged_at,
  first_commit: .head.sha
}'

# Get first commit timestamp
gh api repos/{owner}/{repo}/commits/{sha} --jq '.commit.author.date'

# Calculate: merged_at - first_commit_date
```

**GraphQL approach**:
```bash
gh api graphql -f query='
query($owner: String!, $repo: String!, $pr: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $pr) {
      createdAt
      mergedAt
      commits(first: 1) {
        nodes {
          commit {
            authoredDate
          }
        }
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}' -F pr=123
```

**Calculation**: `lead_time = mergedAt - first_commit.authoredDate`

---

### 2. PR Cycle Time (PR Creation to Merge)
**What it measures**: Time from PR creation to merge. Indicates code review and merge efficiency.
**Why it matters**: Shorter cycle times = faster feedback loops and reduced context switching.
**Unit**: Hours or days
**Extraction**:
```bash
# Get PR lifecycle timestamps
gh pr view {pr_number} --json createdAt,mergedAt,closedAt

# Or via REST API
gh api repos/{owner}/{repo}/pulls/{pr_number} --jq '{
  created_at,
  merged_at,
  state
}'
```

**Calculation**: `cycle_time = mergedAt - createdAt`

**Bulk extraction for analysis**:
```bash
# Get all merged PRs in last 30 days
gh api graphql --paginate -f query='
query($owner: String!, $repo: String!, $endCursor: String) {
  repository(owner: $owner, name: $repo) {
    pullRequests(states: MERGED, first: 100, after: $endCursor) {
      nodes {
        number
        createdAt
        mergedAt
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}'
```

---

### 3. Time to First Review
**What it measures**: Time from PR creation to first review submission.
**Why it matters**: Indicates team responsiveness and review queue health.
**Unit**: Hours
**Extraction**:
```bash
# GraphQL with review timestamps
gh api graphql -f query='
query($owner: String!, $repo: String!, $pr: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $pr) {
      createdAt
      reviews(first: 1) {
        nodes {
          submittedAt
          state
        }
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}' -F pr=123
```

**Calculation**: `time_to_first_review = first_review.submittedAt - createdAt`

**Alternative REST approach**:
```bash
# Get PR reviews
gh api repos/{owner}/{repo}/pulls/{pr_number}/reviews --jq '
  sort_by(.submitted_at) | .[0] | .submitted_at
'

# Get PR creation time
gh api repos/{owner}/{repo}/pulls/{pr_number} --jq '.created_at'
```

---

### 4. Review Duration
**What it measures**: Total time spent in review (from first to last review).
**Why it matters**: Identifies bottlenecks in the review process.
**Unit**: Hours or days
**Extraction**:
```bash
# Get all reviews with timestamps
gh api repos/{owner}/{repo}/pulls/{pr_number}/reviews --jq '
  [.[] | .submitted_at] | {
    first: min,
    last: max,
    count: length
  }
'
```

**GraphQL**:
```bash
gh api graphql -f query='
query($owner: String!, $repo: String!, $pr: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $pr) {
      reviews(first: 100) {
        nodes {
          submittedAt
          state
          author {
            login
          }
        }
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}' -F pr=123
```

**Calculation**: `review_duration = last_review.submittedAt - first_review.submittedAt`

---

### 5. Time in Review Iterations
**What it measures**: Number of review cycles and time between them.
**Why it matters**: High iteration counts suggest unclear requirements or code quality issues.
**Unit**: Count and hours per iteration
**Extraction**:
```bash
# Get review threads and resolution status
gh api graphql -f query='
query($owner: String!, $repo: String!, $pr: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $pr) {
      reviewThreads(first: 100) {
        nodes {
          isResolved
          isOutdated
          comments(first: 100) {
            nodes {
              createdAt
              body
            }
          }
        }
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}' -F pr=123
```

**Calculation**: Count review thread interactions and measure time between pushes.

---

### 6. Merge Queue Wait Time
**What it measures**: Time PR spends waiting in merge queue before merge.
**Why it matters**: Extended queue times indicate CI bottlenecks or over-queuing.
**Unit**: Minutes
**Extraction**:
```bash
# GraphQL with merge queue data
gh api graphql -f query='
query($owner: String!, $repo: String!, $pr: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $pr) {
      mergeQueueEntry {
        state
        position
        estimatedTimeToMerge
        enqueuedAt
      }
      timeline(first: 100) {
        nodes {
          __typename
          ... on AddedToMergeQueueEvent {
            createdAt
            actor {
              login
            }
          }
        }
      }
      mergedAt
    }
  }
}' -F owner='{owner}' -F repo='{repo}' -F pr=123
```

**Calculation**: `queue_wait_time = mergedAt - AddedToMergeQueueEvent.createdAt`

---

## Deployment Frequency Metrics

### 7. Production Deployment Frequency
**What it measures**: Number of successful deployments to production per time period.
**Why it matters**: Core DORA metric. Elite teams deploy multiple times per day.
**Unit**: Deployments per day/week
**Extraction**:

**Via Deployments API**:
```bash
# Get deployments to production
gh api repos/{owner}/{repo}/deployments \
  -f environment=production \
  -f per_page=100 \
  --paginate | jq -r '.[] | {
    id,
    environment,
    created_at,
    ref,
    sha
  }'
```

**Via Workflow Runs** (if using GitHub Actions for deployments):
```bash
# Get successful workflow runs for deployment workflow
gh api repos/{owner}/{repo}/actions/workflows/{workflow_id}/runs \
  -f status=success \
  -f branch=main \
  -f per_page=100 \
  --paginate | jq -r '.workflow_runs[] | {
    id,
    name,
    created_at,
    updated_at,
    conclusion
  }'
```

**Via Releases** (if using GitHub releases):
```bash
# Get releases (non-draft, non-prerelease)
gh api repos/{owner}/{repo}/releases --paginate | jq -r '
  [.[] | select(.draft == false and .prerelease == false)] | {
    total: length,
    releases: [.[] | {
      tag_name,
      created_at,
      published_at
    }]
  }
'
```

**Calculation**: Count deployments/releases within time window (e.g., last 30 days) / days = deployments per day

---

### 8. Deployment Success Rate
**What it measures**: Percentage of successful deployments vs total attempts.
**Why it matters**: Indicates deployment process reliability.
**Unit**: Percentage
**Extraction**:
```bash
# Get deployment statuses
gh api repos/{owner}/{repo}/deployments/{deployment_id}/statuses | jq -r '
  .[] | {
    state,
    created_at,
    description
  }
'

# For workflow-based deployments
gh api repos/{owner}/{repo}/actions/workflows/{workflow_id}/runs \
  -f branch=main \
  --paginate | jq -r '
  .workflow_runs | {
    total: length,
    success: [.[] | select(.conclusion == "success")] | length,
    failure: [.[] | select(.conclusion == "failure")] | length,
    success_rate: (([.[] | select(.conclusion == "success")] | length) / length * 100)
  }
'
```

**Calculation**: `success_rate = (successful_deployments / total_deployments) * 100`

---

### 9. Time Between Deployments
**What it measures**: Average time interval between consecutive deployments.
**Why it matters**: Lower intervals = more continuous delivery.
**Unit**: Hours
**Extraction**:
```bash
# Get deployment timestamps
gh api repos/{owner}/{repo}/deployments \
  -f environment=production \
  --paginate | jq -r '[.[] | .created_at] | sort |
  [range(length - 1) as $i |
    ((.[($i + 1)] | fromdateiso8601) - (.[($i)] | fromdateiso8601)) / 3600
  ] | {
    avg_hours_between: (add / length),
    min_hours: min,
    max_hours: max
  }'
```

**Calculation**: For each consecutive pair of deployments, calculate time difference; then average.

---

## PR/Code Review Velocity Metrics

### 10. PR Throughput
**What it measures**: Number of PRs merged per time period.
**Why it matters**: Indicates team velocity and delivery capacity.
**Unit**: Count per week/month
**Extraction**:
```bash
# Get merged PRs in date range
gh api graphql -f query='
query($owner: String!, $repo: String!, $since: DateTime!) {
  repository(owner: $owner, name: $repo) {
    pullRequests(states: MERGED, first: 100, orderBy: {field: UPDATED_AT, direction: DESC}) {
      nodes {
        number
        mergedAt
        author {
          login
        }
      }
      totalCount
    }
  }
}' -F owner='{owner}' -F repo='{repo}' -F since='2025-01-01T00:00:00Z'
```

**Alternative REST**:
```bash
# Search for merged PRs
gh api search/issues \
  -f q="repo:{owner}/{repo} is:pr is:merged merged:>2025-01-01" \
  --paginate | jq '.items | length'
```

**Calculation**: Count merged PRs in time window / time period

---

### 11. PR Size Distribution
**What it measures**: Distribution of PR sizes (lines changed, files changed).
**Why it matters**: Smaller PRs = faster reviews and lower defect rates.
**Unit**: Lines of code, file count
**Extraction**:
```bash
# Get PR with stats
gh api repos/{owner}/{repo}/pulls/{pr_number} --jq '{
  number,
  additions,
  deletions,
  changed_files,
  total_changes: (.additions + .deletions)
}'

# Bulk extraction
gh api graphql --paginate -f query='
query($owner: String!, $repo: String!, $endCursor: String) {
  repository(owner: $owner, name: $repo) {
    pullRequests(first: 100, after: $endCursor, states: MERGED) {
      nodes {
        number
        additions
        deletions
        changedFiles
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}'
```

**Calculation**: Categorize PRs by size (XS: <10 lines, S: 10-100, M: 100-500, L: 500-1000, XL: >1000)

---

### 12. Review Approval Time
**What it measures**: Time from last commit to approval.
**Why it matters**: Indicates review process efficiency.
**Unit**: Hours
**Extraction**:
```bash
# Get last commit and approval times
gh api graphql -f query='
query($owner: String!, $repo: String!, $pr: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $pr) {
      commits(last: 1) {
        nodes {
          commit {
            committedDate
          }
        }
      }
      reviews(first: 100) {
        nodes {
          state
          submittedAt
        }
      }
      latestReviews(first: 10) {
        nodes {
          state
          submittedAt
        }
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}' -F pr=123
```

**Calculation**: Find first approval with state="APPROVED" after last commit; `approval_time = approval.submittedAt - last_commit.committedDate`

---

### 13. Review Participation Rate
**What it measures**: Percentage of team members participating in reviews.
**Why it matters**: Distributed review load = knowledge sharing and reduced bottlenecks.
**Unit**: Percentage
**Extraction**:
```bash
# Get reviewers for all PRs in a time period
gh api graphql -f query='
query($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    pullRequests(first: 100, states: MERGED) {
      nodes {
        number
        reviews(first: 100) {
          nodes {
            author {
              login
            }
          }
        }
        participants(first: 100) {
          nodes {
            login
          }
        }
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}'

# Get organization members
gh api orgs/{org}/members --paginate | jq '[.[] | .login]'
```

**Calculation**: `participation_rate = (unique_reviewers / total_team_members) * 100`

---

### 14. Average Review Comments per PR
**What it measures**: Number of review comments (inline + general) per PR.
**Why it matters**: High comment counts may indicate quality issues or over-detailed reviews.
**Unit**: Count
**Extraction**:
```bash
# Get review comments count
gh api repos/{owner}/{repo}/pulls/{pr_number}/comments | jq 'length'

# Get review bodies
gh api repos/{owner}/{repo}/pulls/{pr_number}/reviews | jq 'length'

# GraphQL comprehensive
gh api graphql -f query='
query($owner: String!, $repo: String!, $pr: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $pr) {
      reviewThreads {
        totalCount
      }
      reviews {
        totalCount
      }
      comments {
        totalCount
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}' -F pr=123
```

**Calculation**: Sum review comments + review threads + general comments

---

### 15. PR Approval Rate (First Pass)
**What it measures**: Percentage of PRs approved on first review without changes.
**Why it matters**: Indicates code quality and clear requirements.
**Unit**: Percentage
**Extraction**:
```bash
# Check review history for pattern: single APPROVED review with no change requests
gh api graphql -f query='
query($owner: String!, $repo: String!, $pr: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $pr) {
      reviews(first: 100) {
        nodes {
          state
          submittedAt
        }
      }
      commits {
        totalCount
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}' -F pr=123
```

**Calculation**: Check if first review state = "APPROVED" and no subsequent commits / total PRs

---

## CI/CD Pipeline Performance Metrics

### 16. Average Workflow Run Duration
**What it measures**: Mean time for workflow runs to complete.
**Why it matters**: Long CI times slow down feedback and delivery.
**Unit**: Minutes
**Extraction**:
```bash
# Get workflow run timing data (REST)
gh api repos/{owner}/{repo}/actions/runs/{run_id}/timing | jq '{
  run_duration_ms,
  run_started_at,
  billable
}'

# Bulk workflow runs
gh api repos/{owner}/{repo}/actions/workflows/{workflow_id}/runs \
  --paginate | jq -r '
  .workflow_runs |
  [.[] | (((.updated_at | fromdateiso8601) - (.run_started_at | fromdateiso8601)) / 60)] | {
    avg_minutes: (add / length),
    min_minutes: min,
    max_minutes: max
  }
'
```

**GraphQL alternative**:
```bash
gh api graphql -f query='
query($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    object(expression: "main") {
      ... on Commit {
        checkSuites(first: 100) {
          nodes {
            workflowRun {
              runNumber
              createdAt
              updatedAt
            }
          }
        }
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}'
```

**Calculation**: `avg_duration = sum(updated_at - run_started_at for all runs) / count`

---

### 17. Workflow Success Rate
**What it measures**: Percentage of workflow runs that succeed vs fail.
**Why it matters**: Indicates pipeline reliability and test stability.
**Unit**: Percentage
**Extraction**:
```bash
# Get workflow run conclusions
gh api repos/{owner}/{repo}/actions/workflows/{workflow_id}/runs \
  --paginate | jq -r '
  .workflow_runs | {
    total: length,
    success: [.[] | select(.conclusion == "success")] | length,
    failure: [.[] | select(.conclusion == "failure")] | length,
    cancelled: [.[] | select(.conclusion == "cancelled")] | length,
    success_rate: (([.[] | select(.conclusion == "success")] | length) / length * 100)
  }
'
```

**Calculation**: `success_rate = (successful_runs / total_runs) * 100`

---

### 18. Average Job Duration per Workflow
**What it measures**: Time each job takes within a workflow.
**Why it matters**: Identifies slow jobs for optimization.
**Unit**: Minutes
**Extraction**:
```bash
# Get jobs for a workflow run
gh api repos/{owner}/{repo}/actions/runs/{run_id}/jobs | jq -r '
  .jobs[] | {
    name,
    started_at,
    completed_at,
    duration_minutes: (((.completed_at | fromdateiso8601) - (.started_at | fromdateiso8601)) / 60)
  }
'

# Get job timing details
gh api repos/{owner}/{repo}/actions/jobs/{job_id} | jq '{
  name,
  started_at,
  completed_at,
  steps: [.steps[] | {
    name,
    started_at,
    completed_at
  }]
}'
```

**Calculation**: `job_duration = completed_at - started_at` for each job

---

### 19. Test Failure Rate
**What it measures**: Percentage of test runs that fail.
**Why it matters**: High failure rates indicate flaky tests or quality issues.
**Unit**: Percentage
**Extraction**:
```bash
# Get check runs for commits
gh api repos/{owner}/{repo}/commits/{sha}/check-runs | jq -r '
  .check_runs | {
    total: length,
    passed: [.[] | select(.conclusion == "success")] | length,
    failed: [.[] | select(.conclusion == "failure")] | length,
    failure_rate: (([.[] | select(.conclusion == "failure")] | length) / length * 100)
  }
'

# Via check suites
gh api repos/{owner}/{repo}/commits/{sha}/check-suites | jq -r '
  .check_suites[] | {
    id,
    conclusion,
    app: .app.name
  }
'
```

**Calculation**: `failure_rate = (failed_checks / total_checks) * 100`

---

### 20. Average Queue Time for Workflow Runs
**What it measures**: Time workflow runs wait for available runners.
**Why it matters**: High queue times indicate runner capacity issues.
**Unit**: Minutes
**Extraction**:
```bash
# Get workflow runs with queue timing
gh api repos/{owner}/{repo}/actions/runs/{run_id}/timing | jq '{
  run_started_at,
  billable,
  run_duration_ms
}'

# Calculate queue time from run data
gh api repos/{owner}/{repo}/actions/runs/{run_id} | jq -r '{
  created_at,
  run_started_at,
  queue_time_minutes: (((.run_started_at | fromdateiso8601) - (.created_at | fromdateiso8601)) / 60)
}'
```

**Calculation**: `queue_time = run_started_at - created_at`

---

### 21. Flaky Test Detection
**What it measures**: Tests that intermittently pass/fail without code changes.
**Why it matters**: Flaky tests reduce confidence and waste time.
**Unit**: Count and percentage
**Extraction**:
```bash
# Get multiple runs for same commit
gh api repos/{owner}/{repo}/commits/{sha}/check-runs --paginate | jq -r '
  .check_runs | group_by(.name) |
  map(select(length > 1) | {
    test_name: .[0].name,
    runs: length,
    conclusions: [.[] | .conclusion] | unique,
    is_flaky: ([.[] | .conclusion] | unique | length > 1)
  })
'
```

**Calculation**: Tests with multiple conclusions for same commit = flaky

---

## Issue/Work Item Throughput Metrics

### 22. Issue Cycle Time
**What it measures**: Time from issue creation to closure.
**Why it matters**: Indicates issue resolution speed.
**Unit**: Days
**Extraction**:
```bash
# Get issue lifecycle
gh api repos/{owner}/{repo}/issues/{issue_number} --jq '{
  number,
  created_at,
  closed_at,
  state
}'

# Bulk issues
gh api graphql -f query='
query($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    issues(first: 100, states: CLOSED) {
      nodes {
        number
        createdAt
        closedAt
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}'
```

**Calculation**: `cycle_time = closedAt - createdAt`

---

### 23. Issue Throughput
**What it measures**: Number of issues closed per time period.
**Why it matters**: Indicates team productivity on issue resolution.
**Unit**: Issues per week
**Extraction**:
```bash
# Search closed issues in time range
gh api search/issues \
  -f q="repo:{owner}/{repo} is:issue is:closed closed:>2025-01-01" \
  --paginate | jq '.items | length'

# Or via GraphQL
gh api graphql -f query='
query($owner: String!, $repo: String!, $since: DateTime!) {
  repository(owner: $owner, name: $repo) {
    issues(first: 100, filterBy: {since: $since}, states: CLOSED) {
      totalCount
    }
  }
}' -F owner='{owner}' -F repo='{repo}' -F since='2025-01-01T00:00:00Z'
```

**Calculation**: Count closed issues in time window / days in window

---

### 24. Time to First Response (Issues)
**What it measures**: Time from issue creation to first comment/response.
**Why it matters**: Indicates responsiveness to community/users.
**Unit**: Hours
**Extraction**:
```bash
# Get issue timeline
gh api repos/{owner}/{repo}/issues/{issue_number}/timeline | jq -r '
  [.[] | select(.event == "commented")] | .[0] | .created_at
'

# Get issue creation
gh api repos/{owner}/{repo}/issues/{issue_number} --jq '.created_at'

# GraphQL comprehensive
gh api graphql -f query='
query($owner: String!, $repo: String!, $issue: Int!) {
  repository(owner: $owner, name: $repo) {
    issue(number: $issue) {
      createdAt
      comments(first: 1) {
        nodes {
          createdAt
        }
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}' -F issue=123
```

**Calculation**: `time_to_first_response = first_comment.createdAt - issue.createdAt`

---

### 25. Issue Backlog Size
**What it measures**: Number of open issues at any point in time.
**Why it matters**: Growing backlogs indicate capacity issues.
**Unit**: Count
**Extraction**:
```bash
# Count open issues
gh api repos/{owner}/{repo}/issues -f state=open | jq 'length'

# With labels filter
gh api repos/{owner}/{repo}/issues -f state=open -f labels=bug | jq 'length'

# GraphQL with filtering
gh api graphql -f query='
query($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    issues(states: OPEN) {
      totalCount
    }
    bugs: issues(states: OPEN, labels: ["bug"]) {
      totalCount
    }
  }
}' -F owner='{owner}' -F repo='{repo}'
```

**Calculation**: Direct count of open issues

---

### 26. Issue Age Distribution
**What it measures**: Distribution of how long issues have been open.
**Why it matters**: Identifies stale work items.
**Unit**: Days
**Extraction**:
```bash
# Get open issues with age
gh api repos/{owner}/{repo}/issues \
  -f state=open \
  --paginate | jq -r '
  .[] | {
    number,
    title,
    created_at,
    age_days: ((now - (.created_at | fromdateiso8601)) / 86400 | floor)
  } | select(.age_days > 0)
'
```

**Calculation**: `age = now - createdAt` (in days); categorize into buckets (0-7, 7-30, 30-90, 90+)

---

## Change Failure Rate Metrics

### 27. Deployment Failure Rate
**What it measures**: Percentage of deployments that fail or require rollback.
**Why it matters**: Core DORA metric. Elite teams have < 15% change failure rate.
**Unit**: Percentage
**Extraction**:

**Via Deployment Statuses**:
```bash
# Get deployment with statuses
gh api repos/{owner}/{repo}/deployments/{deployment_id}/statuses | jq -r '
  [.[] | {state, created_at}] |
  {
    total_states: length,
    failures: [.[] | select(.state == "failure" or .state == "error")] | length,
    success: [.[] | select(.state == "success")] | length
  }
'

# Aggregate across deployments
gh api repos/{owner}/{repo}/deployments \
  -f environment=production \
  --paginate | jq -r '
  [.[] | .id] as $deployment_ids |
  # Then fetch statuses for each deployment
'
```

**Via Workflow Runs**:
```bash
# For deployment workflows
gh api repos/{owner}/{repo}/actions/workflows/{workflow_id}/runs \
  -f branch=main \
  --paginate | jq -r '
  .workflow_runs | {
    total: length,
    failed: [.[] | select(.conclusion == "failure")] | length,
    failure_rate: (([.[] | select(.conclusion == "failure")] | length) / length * 100)
  }
'
```

**Calculation**: `failure_rate = (failed_deployments / total_deployments) * 100`

---

### 28. Hotfix/Patch Release Frequency
**What it measures**: Number of emergency fixes deployed after initial release.
**Why it matters**: Indicates quality of initial deployments.
**Unit**: Count per deployment cycle
**Extraction**:
```bash
# Get releases with hotfix/patch patterns
gh api repos/{owner}/{repo}/releases --paginate | jq -r '
  [.[] | select(.tag_name | test("hotfix|patch|v[0-9]+\\.[0-9]+\\.[1-9][0-9]*"))] | {
    total: length,
    releases: [.[] | {
      tag_name,
      published_at,
      name
    }]
  }
'

# Or check commits with fix messages after deployments
gh api search/commits \
  -f q="repo:{owner}/{repo} merge:false fix OR hotfix OR patch" \
  --paginate
```

**Calculation**: Count hotfix releases / total releases

---

### 29. Rollback Frequency
**What it measures**: How often deployments are reverted/rolled back.
**Why it matters**: Direct indicator of deployment quality issues.
**Unit**: Count and percentage
**Extraction**:
```bash
# Track via deployment statuses with "inactive" or custom rollback states
gh api repos/{owner}/{repo}/deployments/{deployment_id}/statuses | jq -r '
  [.[] | select(.state == "inactive" or (.description | contains("rollback")))] | length
'

# Or track via commit messages
gh api search/commits \
  -f q="repo:{owner}/{repo} revert OR rollback" \
  --paginate | jq '.items | length'

# Track via workflow runs tagged as rollbacks
gh api repos/{owner}/{repo}/actions/runs \
  -f event=workflow_dispatch \
  --paginate | jq -r '
  .workflow_runs | [.[] | select(.name | contains("Rollback") or contains("Revert"))] | length
'
```

**Calculation**: `rollback_rate = (rollback_count / deployment_count) * 100`

---

### 30. Post-Deployment Bug Rate
**What it measures**: Bugs reported within X days of deployment.
**Why it matters**: Measures escaped defects and testing effectiveness.
**Unit**: Count per deployment
**Extraction**:
```bash
# Get issues labeled as bugs created after deployment
# First get deployment timestamp
deployment_time=$(gh api repos/{owner}/{repo}/deployments/{deployment_id} --jq '.created_at')

# Then search for bugs created after that time
gh api search/issues \
  -f q="repo:{owner}/{repo} is:issue label:bug created:>${deployment_time}" | jq '.total_count'

# Or via GraphQL with timeline correlation
gh api graphql -f query='
query($owner: String!, $repo: String!, $since: DateTime!) {
  repository(owner: $owner, name: $repo) {
    issues(first: 100, labels: ["bug"], filterBy: {since: $since}) {
      totalCount
      nodes {
        number
        createdAt
        title
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}' -F since="${deployment_time}"
```

**Calculation**: Count bugs created within N days of deployment

---

## Recovery Time Metrics

### 31. Mean Time to Recovery (MTTR)
**What it measures**: Average time to recover from production incidents.
**Why it matters**: Core DORA metric. Elite teams recover in < 1 hour.
**Unit**: Hours
**Extraction**:

**Via Issue Tracking**:
```bash
# Get incidents (issues labeled as incident/outage)
gh api graphql -f query='
query($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    incidents: issues(first: 100, labels: ["incident", "outage"], states: CLOSED) {
      nodes {
        number
        createdAt
        closedAt
        labels(first: 10) {
          nodes {
            name
          }
        }
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}'
```

**Via Deployment Rollbacks**:
```bash
# Time from failed deployment to successful recovery deployment
# Get failed deployment time
failed_time=$(gh api repos/{owner}/{repo}/deployments/{failed_deployment_id} --jq '.created_at')

# Get next successful deployment time
recovery_time=$(gh api repos/{owner}/{repo}/deployments \
  -f environment=production | jq -r '
  [.[] | select((.created_at | fromdateiso8601) > ($failed_time | fromdateiso8601))] |
  .[0].created_at
')

# Calculate recovery time
```

**Calculation**: `MTTR = avg(recovery_time - incident_time)` for all incidents

---

### 32. Incident Detection Time
**What it measures**: Time from deployment to incident detection.
**Why it matters**: Faster detection = faster recovery.
**Unit**: Minutes
**Extraction**:
```bash
# Correlate deployment time with incident creation
# Get deployment
deployment_time=$(gh api repos/{owner}/{repo}/deployments/{deployment_id} --jq '.created_at')

# Get related incident
incident_time=$(gh api repos/{owner}/{repo}/issues/{incident_number} --jq '.created_at')

# Calculate detection time (can be automated with labels/references)
```

**Calculation**: `detection_time = incident.createdAt - deployment.created_at`

---

### 33. Time to Rollback
**What it measures**: Time from incident detection to successful rollback.
**Why it matters**: Indicates rollback process efficiency.
**Unit**: Minutes
**Extraction**:
```bash
# Track rollback deployment timing
rollback_initiated=$(gh api repos/{owner}/{repo}/deployments/{rollback_deployment_id} --jq '.created_at')

rollback_completed=$(gh api repos/{owner}/{repo}/deployments/{rollback_deployment_id}/statuses | jq -r '
  [.[] | select(.state == "success")] | .[0].created_at
')
```

**Calculation**: `rollback_time = rollback_completed - incident_detected`

---

## Code Churn / Rework Metrics

### 34. Code Churn Rate
**What it measures**: Lines of code added, modified, then deleted within short time period.
**Why it matters**: High churn indicates rework, unclear requirements, or experimentation.
**Unit**: Percentage or count
**Extraction**:
```bash
# Get commit statistics over time
gh api repos/{owner}/{repo}/stats/code_frequency | jq -r '
  .[] | {
    week: (.[0] | todate),
    additions: .[1],
    deletions: .[2],
    net: (.[1] + .[2]),
    churn: ((.[2] | if . < 0 then -. else . end) / (.[1] | if . > 0 then . else 1 end) * 100)
  }
'

# Per contributor churn
gh api repos/{owner}/{repo}/stats/contributors --paginate | jq -r '
  .[] | {
    author: .author.login,
    total_additions: [.weeks[] | .[1]] | add,
    total_deletions: [.weeks[] | .[2]] | add,
    churn_rate: (([.weeks[] | .[2]] | add) / ([.weeks[] | .[1]] | add) * 100)
  }
'
```

**Calculation**: `churn_rate = (deletions / additions) * 100` over time window

**Note**: For repos with 10,000+ commits, this endpoint returns 0 values or 422 errors. Use Git directly:
```bash
git log --pretty="format:" --date=raw --shortstat --no-renames --no-merges
```

---

### 35. File Change Frequency
**What it measures**: Number of times files are modified.
**Why it matters**: Frequently changed files may indicate hotspots or instability.
**Unit**: Count per file
**Extraction**:
```bash
# Get commits with file changes
gh api repos/{owner}/{repo}/commits/{sha} | jq -r '
  .files[] | {
    filename,
    additions,
    deletions,
    changes
  }
'

# Aggregate across multiple commits (requires iterating)
# Use git log locally for better performance:
# git log --name-only --pretty=format: | sort | uniq -c | sort -rn
```

**Calculation**: Count occurrences of each file across commits

---

### 36. Revert Rate
**What it measures**: Percentage of commits that are later reverted.
**Why it matters**: Indicates rushed commits or quality issues.
**Unit**: Percentage
**Extraction**:
```bash
# Search for revert commits
gh api search/commits \
  -f q="repo:{owner}/{repo} revert" \
  --paginate | jq '.items | length'

# Get total commits in same period
gh api repos/{owner}/{repo}/commits --paginate | jq '. | length'

# Or via GraphQL for commit messages
gh api graphql -f query='
query($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    ref(qualifiedName: "main") {
      target {
        ... on Commit {
          history(first: 100) {
            nodes {
              message
              committedDate
            }
          }
        }
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}' | jq '
  .data.repository.ref.target.history.nodes |
  [.[] | select(.message | contains("Revert") or contains("revert"))] | length
'
```

**Calculation**: `revert_rate = (revert_commits / total_commits) * 100`

---

### 37. Additions vs Deletions Ratio
**What it measures**: Ratio of code added vs removed over time.
**Why it matters**: Sustained high additions may indicate accumulating technical debt.
**Unit**: Ratio
**Extraction**:
```bash
# Get code frequency stats
gh api repos/{owner}/{repo}/stats/code_frequency | jq -r '
  [.[] | {
    week: (.[0] | todate),
    additions: .[1],
    deletions: .[2],
    ratio: (.[1] / (if .[2] != 0 then -(.[2]) else 1 end))
  }]
'
```

**Calculation**: `ratio = total_additions / abs(total_deletions)`

---

## Release Cadence Metrics

### 38. Release Frequency
**What it measures**: Number of releases per time period.
**Why it matters**: Indicates delivery rhythm and predictability.
**Unit**: Releases per month
**Extraction**:
```bash
# Get all releases
gh api repos/{owner}/{repo}/releases --paginate | jq -r '
  [.[] | select(.draft == false)] | {
    total: length,
    releases: [.[] | {
      tag_name,
      published_at,
      prerelease
    }]
  }
'

# Filter by date range and calculate frequency
gh api repos/{owner}/{repo}/releases --paginate | jq -r '
  [.[] | select(
    .published_at >= "2025-01-01T00:00:00Z" and
    .draft == false and
    .prerelease == false
  )] | {
    count: length,
    first: (.[0].published_at),
    last: (.[-1].published_at)
  }
'
```

**Calculation**: Count releases in time window / days * 30 = releases per month

---

### 39. Time Between Releases
**What it measures**: Average interval between consecutive releases.
**Why it matters**: Lower variance = more predictable delivery.
**Unit**: Days
**Extraction**:
```bash
# Get release timestamps and calculate intervals
gh api repos/{owner}/{repo}/releases --paginate | jq -r '
  [.[] | select(.draft == false and .prerelease == false) | .published_at] |
  sort |
  [range(length - 1) as $i |
    ((.[($i + 1)] | fromdateiso8601) - (.[($i)] | fromdateiso8601)) / 86400
  ] | {
    avg_days: (add / length),
    min_days: min,
    max_days: max,
    std_dev: (. as $data | (add / length) as $mean |
      ([.[] | (. - $mean) | . * .] | add / length | sqrt))
  }
'
```

**Calculation**: For each consecutive pair, `interval = release[n+1].published_at - release[n].published_at`; then average

---

### 40. Major vs Minor vs Patch Release Ratio
**What it measures**: Distribution of release types (semver).
**Why it matters**: Indicates type of changes being delivered.
**Unit**: Percentage
**Extraction**:
```bash
# Parse release tags for semantic versioning
gh api repos/{owner}/{repo}/releases --paginate | jq -r '
  [.[] | select(.draft == false)] |
  {
    total: length,
    major: [.[] | select(.tag_name | test("v[0-9]+\\.0\\.0"))] | length,
    minor: [.[] | select(.tag_name | test("v[0-9]+\\.[1-9][0-9]*\\.0"))] | length,
    patch: [.[] | select(.tag_name | test("v[0-9]+\\.[0-9]+\\.[1-9][0-9]*"))] | length
  }
'
```

**Calculation**: Categorize based on semver pattern and calculate percentages

---

### 41. Pre-release vs Production Release Ratio
**What it measures**: Ratio of beta/RC releases to production releases.
**Why it matters**: Indicates release testing discipline.
**Unit**: Ratio
**Extraction**:
```bash
# Count prerelease vs production releases
gh api repos/{owner}/{repo}/releases --paginate | jq -r '
  {
    total: length,
    prerelease: [.[] | select(.prerelease == true)] | length,
    production: [.[] | select(.prerelease == false and .draft == false)] | length,
    ratio: ([.[] | select(.prerelease == true)] | length) /
           ([.[] | select(.prerelease == false)] | length)
  }
'
```

**Calculation**: `ratio = prerelease_count / production_count`

---

## Branch Management Metrics

### 42. Branch Lifetime (Age)
**What it measures**: Time from branch creation to merge/close.
**Why it matters**: Long-lived branches = integration risk and stale code.
**Unit**: Days
**Extraction**:
```bash
# Get PR with branch info
gh api graphql -f query='
query($owner: String!, $repo: String!, $pr: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $pr) {
      headRef {
        target {
          ... on Commit {
            committedDate
          }
        }
      }
      baseRef {
        target {
          ... on Commit {
            committedDate
          }
        }
      }
      createdAt
      mergedAt
    }
  }
}' -F owner='{owner}' -F repo='{repo}' -F pr=123

# Get first commit on branch
gh api repos/{owner}/{repo}/commits \
  -f sha={branch_name} \
  --paginate | jq -r '.[-1].commit.author.date'
```

**Calculation**: `branch_lifetime = mergedAt - first_commit_on_branch.date`

---

### 43. Active Branch Count
**What it measures**: Number of active (open) branches at any point.
**Why it matters**: Too many branches = coordination overhead and merge conflicts.
**Unit**: Count
**Extraction**:
```bash
# Get all branches
gh api repos/{owner}/{repo}/branches --paginate | jq 'length'

# Get branches with recent activity
gh api repos/{owner}/{repo}/branches --paginate | jq -r '
  [.[] | {
    name,
    protected: .protected,
    commit_date: .commit.commit.author.date,
    age_days: ((now - (.commit.commit.author.date | fromdateiso8601)) / 86400 | floor)
  }]
'

# GraphQL approach
gh api graphql -f query='
query($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    refs(refPrefix: "refs/heads/", first: 100) {
      totalCount
      nodes {
        name
        target {
          ... on Commit {
            committedDate
          }
        }
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}'
```

**Calculation**: Direct count of branches

---

### 44. Stale Branch Count
**What it measures**: Branches with no commits in X days (e.g., 30+ days).
**Why it matters**: Stale branches clutter repository and indicate abandoned work.
**Unit**: Count
**Extraction**:
```bash
# Get branches and filter by last commit date
gh api repos/{owner}/{repo}/branches --paginate | jq -r '
  [.[] | {
    name,
    last_commit: .commit.commit.author.date,
    age_days: ((now - (.commit.commit.author.date | fromdateiso8601)) / 86400 | floor)
  } | select(.age_days > 30)]
'
```

**Calculation**: Count branches where `(now - last_commit_date) > threshold_days`

---

### 45. Branch Divergence (Commits Behind Main)
**What it measures**: Number of commits a feature branch is behind the main branch.
**Why it matters**: High divergence = difficult merges and integration issues.
**Unit**: Commit count
**Extraction**:
```bash
# Compare branch with main
gh api repos/{owner}/{repo}/compare/main...{branch_name} | jq -r '{
  ahead_by: .ahead_by,
  behind_by: .behind_by,
  total_commits: .total_commits,
  status
}'

# GraphQL approach
gh api graphql -f query='
query($owner: String!, $repo: String!, $base: String!, $head: String!) {
  repository(owner: $owner, name: $repo) {
    comparison: compare(baseRef: $base, headRef: $head) {
      aheadBy
      behindBy
      status
    }
  }
}' -F owner='{owner}' -F repo='{repo}' -F base='main' -F head='{branch_name}'
```

**Calculation**: Use `behind_by` field directly

---

### 46. Merge Conflict Rate
**What it measures**: Percentage of PRs with merge conflicts.
**Why it matters**: Indicates coordination issues or large changes.
**Unit**: Percentage
**Extraction**:
```bash
# Check PR mergeable state
gh api repos/{owner}/{repo}/pulls/{pr_number} --jq '{
  number,
  mergeable_state,
  mergeable
}'

# Bulk check for conflicts
gh api graphql -f query='
query($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    pullRequests(first: 100, states: OPEN) {
      nodes {
        number
        mergeable
        mergeStateStatus
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}' | jq '
  .data.repository.pullRequests.nodes | {
    total: length,
    conflicting: [.[] | select(.mergeable == "CONFLICTING")] | length,
    conflict_rate: (([.[] | select(.mergeable == "CONFLICTING")] | length) / length * 100)
  }
'
```

**Calculation**: `conflict_rate = (PRs_with_conflicts / total_PRs) * 100`

---

### 47. Average Commits per Branch
**What it measures**: Mean number of commits in feature branches before merge.
**Why it matters**: Too many commits may indicate scope creep; too few may indicate squashing issues.
**Unit**: Count
**Extraction**:
```bash
# Get PR commit count
gh api repos/{owner}/{repo}/pulls/{pr_number} --jq '{
  number,
  commits
}'

# Bulk analysis
gh api graphql -f query='
query($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    pullRequests(first: 100, states: MERGED) {
      nodes {
        number
        commits {
          totalCount
        }
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}' | jq '
  .data.repository.pullRequests.nodes |
  [.[] | .commits.totalCount] | {
    avg_commits: (add / length),
    min: min,
    max: max
  }
'
```

**Calculation**: `avg = sum(PR.commits) / total_merged_PRs`

---

## Additional Advanced Metrics

### 48. Commit Activity by Day of Week
**What it measures**: Distribution of commits across weekdays.
**Why it matters**: Identifies work patterns and potential burnout indicators (weekend work).
**Unit**: Count per day
**Extraction**:
```bash
# Get commit activity stats
gh api repos/{owner}/{repo}/stats/commit_activity | jq -r '
  .[] | {
    week: .week,
    total: .total,
    days: .days
  }
'

# GraphQL for recent commits
gh api graphql -f query='
query($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    ref(qualifiedName: "main") {
      target {
        ... on Commit {
          history(first: 100) {
            nodes {
              committedDate
              author {
                name
              }
            }
          }
        }
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}'
```

**Calculation**: Group commits by day of week and count

---

### 49. Contributor Retention
**What it measures**: Percentage of contributors who remain active over time.
**Why it matters**: Indicates project health and team stability.
**Unit**: Percentage
**Extraction**:
```bash
# Get contributor statistics
gh api repos/{owner}/{repo}/stats/contributors --paginate | jq -r '
  [.[] | {
    author: .author.login,
    total_commits: .total,
    weeks: [.weeks[] | select(.c > 0)] | length,
    last_active: [.weeks[] | select(.c > 0)] | max_by(.w) | .w
  }]
'

# Track active contributors over time windows
```

**Calculation**: `retention = (contributors_active_in_both_periods / contributors_in_first_period) * 100`

---

### 50. PR Review Load Distribution
**What it measures**: Distribution of review requests across team members.
**Why it matters**: Uneven distribution = bottlenecks and burnout risk.
**Unit**: Count per reviewer
**Extraction**:
```bash
# Get review requests distribution
gh api graphql -f query='
query($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    pullRequests(first: 100, states: MERGED) {
      nodes {
        number
        reviews(first: 100) {
          nodes {
            author {
              login
            }
          }
        }
        reviewRequests(first: 10) {
          nodes {
            requestedReviewer {
              ... on User {
                login
              }
            }
          }
        }
      }
    }
  }
}' -F owner='{owner}' -F repo='{repo}' | jq '
  .data.repository.pullRequests.nodes |
  [.[] | .reviews.nodes[] | .author.login] |
  group_by(.) |
  map({reviewer: .[0], review_count: length})
'
```

**Calculation**: Count reviews per reviewer and calculate distribution metrics (std dev, min, max, median)

---

## Important Notes & Limitations

### API Rate Limits
- **REST API**: 5,000 requests/hour (authenticated)
- **GraphQL API**: 5,000 points/hour (authenticated)
- Use `--paginate` carefully as it consumes multiple requests
- Check rate limit status: `gh api rate_limit`

### Repository Size Limitations
- **Stats endpoints** (code_frequency, contributors): Return 0 or 422 for repos with 10,000+ commits
- **Workaround**: Use Git CLI directly for large repos

### Caching Behavior
- Statistics endpoints cache data; first request may return 202 (processing)
- Cache invalidates on push to default branch
- Re-request after a few seconds if you get 202

### Authentication
```bash
# Login to GitHub CLI
gh auth login

# Verify authentication
gh auth status

# Use with specific token
export GH_TOKEN=your_token_here
```

### Pagination Best Practices
```bash
# GraphQL pagination
gh api graphql --paginate -f query='...'

# REST pagination
gh api repos/{owner}/{repo}/issues --paginate

# Limit pages
gh api repos/{owner}/{repo}/issues --paginate -f per_page=100 | jq '.[0:500]'
```

### Date Filtering
```bash
# ISO 8601 format
since='2025-01-01T00:00:00Z'

# In search queries
gh api search/issues -f q="repo:{owner}/{repo} created:>2025-01-01"

# GraphQL DateTime type
-F since='2025-01-01T00:00:00Z'
```

### JSON Processing Tips
```bash
# Pretty print
gh api repos/{owner}/{repo} | jq '.'

# Extract specific fields
gh api repos/{owner}/{repo}/pulls --jq '.[] | {number, title, state}'

# Calculate in jq
jq 'map(.value) | add / length'  # average
jq 'map(.value) | min'  # minimum
jq 'map(.value) | max'  # maximum
```

---

## Recommended Metrics Dashboards by Team Role

### Engineering Managers
1. PR Cycle Time (avg, p50, p90)
2. Deployment Frequency
3. Change Failure Rate
4. PR Throughput
5. Review Load Distribution

### Tech Leads
1. Code Churn Rate
2. Test Failure Rate
3. Review Approval Time
4. Branch Divergence
5. Workflow Success Rate

### DevOps/SRE
1. MTTR
2. Deployment Success Rate
3. Workflow Run Duration
4. Queue Time
5. Rollback Frequency

### Product Managers
1. Issue Throughput
2. Time to First Response
3. Release Frequency
4. Feature Deployment Frequency
5. Issue Backlog Size

---

## Example: Complete DORA Metrics Extraction

```bash
#!/bin/bash
# Extract all 4 DORA metrics for a repository

OWNER="your-org"
REPO="your-repo"
DAYS=30

echo "=== DORA Metrics for ${OWNER}/${REPO} (last ${DAYS} days) ==="

# 1. Deployment Frequency
echo "\n1. Deployment Frequency"
gh api repos/${OWNER}/${REPO}/deployments \
  -f environment=production \
  --paginate | jq -r "
  [.[] | select((.created_at | fromdateiso8601) > (now - (${DAYS} * 86400)))] |
  {
    total_deployments: length,
    deployments_per_day: (length / ${DAYS}),
    deployments_per_week: (length / ${DAYS} * 7)
  }"

# 2. Lead Time for Changes
echo "\n2. Lead Time for Changes"
gh api graphql -f query='
query($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    pullRequests(first: 100, states: MERGED, orderBy: {field: UPDATED_AT, direction: DESC}) {
      nodes {
        number
        createdAt
        mergedAt
        commits(first: 1) {
          nodes {
            commit {
              authoredDate
            }
          }
        }
      }
    }
  }
}' -F owner=${OWNER} -F repo=${REPO} | jq -r '
  .data.repository.pullRequests.nodes |
  map({
    number,
    lead_time_hours: (((.mergedAt | fromdateiso8601) - (.commits.nodes[0].commit.authoredDate | fromdateiso8601)) / 3600)
  }) |
  {
    avg_lead_time_hours: ([.[] | .lead_time_hours] | add / length),
    median_lead_time_hours: ([.[] | .lead_time_hours] | sort | .[length / 2])
  }'

# 3. Change Failure Rate
echo "\n3. Change Failure Rate"
gh api repos/${OWNER}/${REPO}/actions/workflows --paginate | jq -r '
  .workflows[] | select(.name | contains("Deploy")) | .id
' | while read workflow_id; do
  gh api repos/${OWNER}/${REPO}/actions/workflows/${workflow_id}/runs \
    -f branch=main \
    --paginate | jq -r "
    .workflow_runs |
    [.[] | select((.created_at | fromdateiso8601) > (now - (${DAYS} * 86400)))] |
    {
      total: length,
      failures: [.[] | select(.conclusion == \"failure\")] | length,
      failure_rate: (([.[] | select(.conclusion == \"failure\")] | length) / length * 100)
    }"
done

# 4. Mean Time to Recovery
echo "\n4. Mean Time to Recovery"
gh api graphql -f query='
query($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    issues(first: 100, labels: ["incident", "outage"], states: CLOSED) {
      nodes {
        number
        createdAt
        closedAt
      }
    }
  }
}' -F owner=${OWNER} -F repo=${REPO} | jq -r '
  .data.repository.issues.nodes |
  map({
    number,
    recovery_time_hours: (((.closedAt | fromdateiso8601) - (.createdAt | fromdateiso8601)) / 3600)
  }) |
  {
    avg_mttr_hours: ([.[] | .recovery_time_hours] | add / length),
    median_mttr_hours: ([.[] | .recovery_time_hours] | sort | .[length / 2])
  }'

echo "\n=== End of DORA Metrics ==="
```

---

## Resources

- **GitHub REST API Docs**: https://docs.github.com/en/rest
- **GitHub GraphQL API Docs**: https://docs.github.com/en/graphql
- **GitHub CLI Manual**: https://cli.github.com/manual/
- **DORA Metrics**: https://www.devops-research.com/research.html
- **Issue Metrics Action**: https://github.com/github/issue-metrics
- **Accelerate (Book)**: https://www.amazon.com/Accelerate-Software-Performing-Technology-Organizations/dp/1942788339

---

**Last Updated**: March 3, 2026
**Maintained by**: Research compilation from GitHub API documentation and industry best practices
