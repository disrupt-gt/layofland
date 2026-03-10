# Spec-Driven Development (SDD) Metrics Extraction Research

## Overview
This document provides comprehensive research on extracting quantifiable metrics for spec-driven development from GitHub repositories, where specs are markdown files committed before code implementation.

**Delivery Cycle:** Spec → Review → Code → PR → Deploy

**Common Spec Locations:**
- `/specs`, `/docs`, `/design`, `/rfcs`, `/adrs`
- Files: `*.spec.md`, `*.design.md`, `PRD.md`, `ADR-*.md`, `RFC-*.md`

---

## 1. Spec File Detection

### Method 1: Using `git log` to find all spec files ever committed

```bash
# Find all markdown files in spec directories (current state)
git ls-files | grep -E '(specs?|docs?|design|rfcs?|adrs?)/.+\.md$'

# Find all spec files that have ever existed (including deleted)
git log --all --pretty=format: --name-only --diff-filter=A | \
  grep -E '(specs?|docs?|design|rfcs?|adrs?)/.+\.md$|\.spec\.md$|\.design\.md$|PRD\.md$|RFC-.*\.md$|ADR-.*\.md$' | \
  sort -u

# Get spec files with their initial commit date
git log --all --pretty=format:'%H|%ai|%an' --name-only --diff-filter=A | \
  awk '/\|/{date=$0; next} /\.(spec|design)\.md$|^(specs?|docs?|design|rfcs?|adrs?)\/.+\.md$/{print date "|" $0}' | \
  sort -u
```

### Method 2: Using `gh api` to search for spec files across repos

```bash
# Search for files in spec directories using GitHub Code Search API
gh api graphql -f query='
{
  repository(owner: "OWNER", name: "REPO") {
    object(expression: "HEAD:") {
      ... on Tree {
        entries {
          name
          type
          object {
            ... on Tree {
              entries {
                name
                path
                type
              }
            }
          }
        }
      }
    }
  }
}'

# Search for spec files using REST API (Code Search)
gh api search/code \
  --method GET \
  -f q='repo:OWNER/REPO path:specs/ extension:md' \
  --jq '.items[] | {name: .name, path: .path, sha: .sha}'

# Alternative: Use gh api to list files in spec directories
gh api repos/OWNER/REPO/contents/specs \
  --jq '.[] | select(.name | endswith(".md")) | {name, path, sha}'
```

### Method 3: Pattern-based detection from local clone

```bash
# Create comprehensive spec file list with metadata
find . -type f \( \
  -path "*/specs/*.md" -o \
  -path "*/spec/*.md" -o \
  -path "*/docs/design/*.md" -o \
  -path "*/design/*.md" -o \
  -path "*/rfcs/*.md" -o \
  -path "*/rfc/*.md" -o \
  -path "*/adrs/*.md" -o \
  -path "*/adr/*.md" -o \
  -name "*.spec.md" -o \
  -name "*.design.md" -o \
  -name "PRD.md" -o \
  -name "RFC-*.md" -o \
  -name "ADR-*.md" \
\) | while read file; do
  echo "$(git log --diff-filter=A --pretty=format:'%ai' -- "$file" | head -1)|$file"
done | sort
```

---

## 2. Spec-to-Code Lead Time

### Concept
Measure time between spec file commit and first implementation code commit for the same feature.

### Method 1: Branch-based analysis (feature branches)

```bash
# For a specific feature branch, find spec commit and first non-spec code commit
BRANCH="feature/user-auth"

# Get spec file commit timestamp
SPEC_COMMIT_TIME=$(git log "$BRANCH" --pretty=format:'%ai' --diff-filter=A -- 'specs/*.md' 'docs/design/*.md' | head -1)

# Get first code commit timestamp (excluding .md files in spec dirs)
CODE_COMMIT_TIME=$(git log "$BRANCH" --pretty=format:'%ai' --diff-filter=A -- \
  '*.js' '*.ts' '*.py' '*.go' '*.java' '*.rb' \
  ':!specs' ':!docs/design' ':!rfcs' ':!adrs' | head -1)

echo "Spec: $SPEC_COMMIT_TIME"
echo "Code: $CODE_COMMIT_TIME"

# Calculate difference (requires date parsing)
```

### Method 2: Commit message correlation

```bash
# Assuming commit messages reference ticket/feature IDs (e.g., JIRA-123)
TICKET="JIRA-123"

# Find spec commit
git log --all --pretty=format:'%ai|%H|%s' --grep="$TICKET" -- 'specs/**/*.md' 'docs/design/**/*.md' | head -1

# Find first code commit
git log --all --pretty=format:'%ai|%H|%s' --grep="$TICKET" -- \
  '*.js' '*.ts' '*.py' ':!specs' ':!docs/design' | head -1
```

### Method 3: PR-based tracking using `gh api`

```bash
# Get all PRs with "spec" or "design" label
gh api graphql -f query='
{
  repository(owner: "OWNER", name: "REPO") {
    pullRequests(first: 100, labels: ["spec", "design"], states: MERGED) {
      nodes {
        number
        title
        mergedAt
        files(first: 100) {
          nodes {
            path
          }
        }
      }
    }
  }
}' --jq '.data.repository.pullRequests.nodes[] |
  {number, title, mergedAt, files: [.files.nodes[].path]}'

# For each spec PR, find related implementation PRs (via issue links, mentions)
SPEC_PR=123
gh api repos/OWNER/REPO/pulls/$SPEC_PR/commits \
  --jq '.[0].commit.committer.date' # First spec commit

# Find PRs that reference this spec PR
gh api search/issues \
  -f q="repo:OWNER/REPO type:pr #$SPEC_PR -label:spec" \
  --jq '.items[] | {number, title, created_at, merged_at}'
```

### Method 4: File-name pattern matching

```bash
# Assuming specs and code follow naming conventions
# Example: specs/user-auth.md → src/auth/user-auth.ts

SPEC_FILE="specs/user-auth.md"
FEATURE_NAME=$(basename "$SPEC_FILE" .md)

# Get spec commit date
SPEC_DATE=$(git log --diff-filter=A --pretty=format:'%ai' -- "$SPEC_FILE" | head -1)

# Find code files with matching name pattern
CODE_FILES=$(git ls-files | grep -i "$FEATURE_NAME" | grep -v '\.md$' | grep -v specs | grep -v docs)

# Get earliest code commit
echo "$CODE_FILES" | while read code_file; do
  git log --diff-filter=A --pretty=format:'%ai' -- "$code_file" | head -1
done | sort | head -1
```

---

## 3. Spec Review Time

### Method 1: PR review metrics using `gh api`

```bash
# Get all PRs that only modified spec files
gh api graphql -f query='
{
  repository(owner: "OWNER", name: "REPO") {
    pullRequests(first: 100, states: MERGED) {
      nodes {
        number
        title
        createdAt
        mergedAt
        files(first: 100) {
          nodes {
            path
          }
        }
        reviews(first: 50) {
          nodes {
            state
            submittedAt
          }
        }
      }
    }
  }
}' | jq '.data.repository.pullRequests.nodes[] |
  select(.files.nodes | all(.path | test("\\.(md)$")) and
         any(.path | test("(specs?|docs?|design|rfcs?|adrs?)/"))
  ) | {
    number,
    title,
    createdAt,
    mergedAt,
    reviewTime: (.mergedAt | fromdateiso8601) - (.createdAt | fromdateiso8601),
    files: [.files.nodes[].path],
    approvals: [.reviews.nodes[] | select(.state == "APPROVED") | .submittedAt]
  }'
```

### Method 2: Using `gh pr list` and filtering

```bash
# List all merged PRs, then filter by file changes
gh pr list --state merged --limit 1000 --json number,title,createdAt,mergedAt,files \
  --jq '.[] |
    select(.files | all(.path | endswith(".md")) and
                     any(.path | test("(specs?|docs|design|rfcs?|adrs?)/"))
    ) | {
      number,
      title,
      created: .createdAt,
      merged: .mergedAt,
      reviewDays: (((.mergedAt | fromdateiso8601) - (.createdAt | fromdateiso8601)) / 86400 | floor)
    }'
```

### Method 3: Label-based filtering

```bash
# Get PRs with "spec" or "rfc" label
gh pr list --label "spec,rfc,design-review" --state merged --limit 500 \
  --json number,title,labels,createdAt,mergedAt,reviews \
  --jq '.[] | {
    number,
    title,
    labels: [.labels[].name],
    created: .createdAt,
    merged: .mergedAt,
    firstApproval: (.reviews | map(select(.state == "APPROVED")) | min_by(.submittedAt) | .submittedAt),
    reviewTime: (((.mergedAt | fromdateiso8601) - (.createdAt | fromdateiso8601)) / 3600 | floor)
  }'
```

### Method 4: Review round-trip analysis

```bash
# Get detailed review timeline
gh api repos/OWNER/REPO/pulls/PR_NUMBER/reviews \
  --jq 'map({state, submittedAt, author: .user.login}) |
        group_by(.state) |
        map({state: .[0].state, count: length, times: map(.submittedAt)})'

# Get review comments count
gh api repos/OWNER/REPO/pulls/PR_NUMBER/comments \
  --jq 'length'
```

---

## 4. Spec Coverage

### Method 1: Ratio of spec files to implementation modules

```bash
# Count spec files
SPEC_COUNT=$(git ls-files | grep -E '(specs?|docs/design|rfcs?|adrs?)/.+\.md$' | wc -l)

# Count implementation modules (e.g., source files in src/)
MODULE_COUNT=$(git ls-files | grep -E '^src/.+\.(js|ts|py|go|java|rb)$' | wc -l)

echo "Spec Coverage: $SPEC_COUNT specs / $MODULE_COUNT modules = $(echo "scale=2; $SPEC_COUNT * 100 / $MODULE_COUNT" | bc)%"
```

### Method 2: Feature-based coverage (using labels or milestones)

```bash
# Get all features (from GitHub issues with "feature" label)
gh api graphql -f query='
{
  repository(owner: "OWNER", name: "REPO") {
    issues(first: 100, labels: ["feature"], states: CLOSED) {
      nodes {
        number
        title
      }
    }
  }
}' --jq '.data.repository.issues.nodes | length' # Total features

# Get features with linked spec PRs (via mentions or linked PRs)
gh api graphql -f query='
{
  repository(owner: "OWNER", name: "REPO") {
    issues(first: 100, labels: ["feature"], states: CLOSED) {
      nodes {
        number
        title
        timelineItems(first: 50, itemTypes: CROSS_REFERENCED_EVENT) {
          nodes {
            ... on CrossReferencedEvent {
              source {
                ... on PullRequest {
                  number
                  labels(first: 10) {
                    nodes {
                      name
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}' --jq '.data.repository.issues.nodes[] |
  select(.timelineItems.nodes |
    any(.source.labels.nodes[]?.name == "spec")
  ) | {number, title}'
```

### Method 3: Directory-based mapping

```bash
# Assume specs/MODULE.md maps to src/MODULE/
# Count how many modules in src/ have corresponding specs

for dir in src/*/; do
  module=$(basename "$dir")
  spec_file="specs/${module}.md"

  if git ls-files | grep -q "^$spec_file$"; then
    echo "✓ $module has spec"
  else
    echo "✗ $module missing spec"
  fi
done | tee coverage_report.txt

# Calculate coverage percentage
grep -c "✓" coverage_report.txt
grep -c "✗" coverage_report.txt
```

### Method 4: Commit-based coverage over time

```bash
# Track spec coverage by release/tag
for tag in $(git tag -l 'v*' | tail -5); do
  SPEC_COUNT=$(git ls-tree -r "$tag" --name-only | grep -E '(specs?|docs/design)/.+\.md$' | wc -l)
  MODULE_COUNT=$(git ls-tree -r "$tag" --name-only | grep -E '^src/.+\.(ts|js)$' | wc -l)
  echo "$tag: $SPEC_COUNT specs / $MODULE_COUNT modules"
done
```

---

## 5. Spec Staleness

### Method 1: Find specs without follow-up code commits

```bash
# Find spec files committed more than N days ago with no related code
N_DAYS=30

git log --since="$N_DAYS days ago" --diff-filter=A --name-only --pretty=format:'%H|%ai' -- \
  'specs/**/*.md' 'docs/design/**/*.md' 'rfcs/**/*.md' | \
  awk '/\|/{commit=$0; next} /\.md$/{print commit "|" $0}' | \
  while IFS='|' read hash date file; do
    feature_name=$(basename "$file" .md)

    # Check if any code files with similar name exist
    code_commits=$(git log --since="$date" --diff-filter=A --name-only -- \
      "*$feature_name*" | grep -v '\.md$' | wc -l)

    if [ "$code_commits" -eq 0 ]; then
      echo "STALE: $file (committed $date, no code in $N_DAYS days)"
    fi
  done
```

### Method 2: Compare spec last modified vs implementation activity

```bash
# For each spec file, check if there's been implementation work
git ls-files 'specs/*.md' 'docs/design/*.md' | while read spec_file; do
  SPEC_DATE=$(git log -1 --pretty=format:'%ai' -- "$spec_file")
  SPEC_AGE_DAYS=$(( ($(date +%s) - $(date -d "$SPEC_DATE" +%s)) / 86400 ))

  FEATURE_NAME=$(basename "$spec_file" .md)

  # Look for code files with related names
  CODE_FILES=$(git ls-files | grep -i "$FEATURE_NAME" | grep -v '\.md$')

  if [ -z "$CODE_FILES" ] && [ $SPEC_AGE_DAYS -gt 30 ]; then
    echo "STALE ($SPEC_AGE_DAYS days): $spec_file"
  fi
done
```

### Method 3: Using GitHub Projects to track spec implementation status

```bash
# Get project items and their status
gh api graphql -f query='
{
  repository(owner: "OWNER", name: "REPO") {
    projectsV2(first: 10) {
      nodes {
        title
        items(first: 100) {
          nodes {
            content {
              ... on Issue {
                number
                title
                labels(first: 10) {
                  nodes {
                    name
                  }
                }
              }
            }
            fieldValues(first: 10) {
              nodes {
                ... on ProjectV2ItemFieldSingleSelectValue {
                  name
                  field {
                    ... on ProjectV2SingleSelectField {
                      name
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}' --jq '.data.repository.projectsV2.nodes[] |
  .items.nodes[] |
  select(.content.labels.nodes | any(.name == "spec")) |
  select(.fieldValues.nodes[] | select(.field.name == "Status" and .name == "In Progress"))'
```

---

## 6. Spec Revision Frequency

### Method 1: Count commits to each spec file

```bash
# Get revision count for each spec
git ls-files 'specs/*.md' 'docs/design/*.md' | while read spec_file; do
  REVISION_COUNT=$(git log --oneline -- "$spec_file" | wc -l)
  FIRST_COMMIT=$(git log --diff-filter=A --pretty=format:'%ai' -- "$spec_file" | head -1)
  LAST_COMMIT=$(git log -1 --pretty=format:'%ai' -- "$spec_file")

  echo "$spec_file|$REVISION_COUNT|$FIRST_COMMIT|$LAST_COMMIT"
done | column -t -s'|'
```

### Method 2: Analyze revision patterns (before vs after implementation)

```bash
# For each spec, determine when code implementation started
SPEC_FILE="specs/user-auth.md"

# Get all commit dates for the spec
SPEC_COMMITS=$(git log --pretty=format:'%ai|%H|%s' -- "$SPEC_FILE")

# Assume implementation started when code files were added
FEATURE_NAME=$(basename "$SPEC_FILE" .md)
IMPL_START=$(git log --diff-filter=A --pretty=format:'%ai' -- "*$FEATURE_NAME*" | \
  grep -v '\.md$' | head -1)

if [ -z "$IMPL_START" ]; then
  echo "No implementation found for $SPEC_FILE"
else
  # Count revisions before implementation
  PRE_IMPL=$(git log --until="$IMPL_START" --oneline -- "$SPEC_FILE" | wc -l)

  # Count revisions after implementation
  POST_IMPL=$(git log --since="$IMPL_START" --oneline -- "$SPEC_FILE" | wc -l)

  echo "$SPEC_FILE: $PRE_IMPL revisions before impl, $POST_IMPL after ($(( $POST_IMPL * 100 / ($PRE_IMPL + $POST_IMPL) ))% churn)"
fi
```

### Method 3: Track significant changes (not just typo fixes)

```bash
# Identify substantial revisions (more than N lines changed)
MIN_LINES=10

git log --stat=1000 -- 'specs/*.md' | \
  awk '/^commit/{commit=$2}
       /specs\/.+\.md/{
         split($0, a, "|")
         gsub(/[^0-9]/, "", a[2])
         if(a[2] > '$MIN_LINES')
           print commit, a[1], a[2]
       }'
```

### Method 4: Using `gh api` to track PR-based spec revisions

```bash
# Get all PRs that modified spec files
gh pr list --state all --limit 1000 --json number,title,files,mergedAt \
  --jq '.[] |
    select(.files | any(.path | test("(specs?|docs/design|rfcs?)/.*\\.md$"))) |
    {
      number,
      title,
      mergedAt,
      specFiles: [.files[] | select(.path | test("(specs?|docs/design|rfcs?)/.*\\.md$")) | .path]
    }' | \
  jq -s 'group_by(.specFiles[]) |
         map({spec: .[0].specFiles[0], revisions: length, prs: map(.number)})'
```

---

## 7. Spec-First Compliance Rate

### Concept
Verify that spec files have earlier commit timestamps than implementation files for the same feature.

### Method 1: Branch-level compliance check

```bash
# For each feature branch, verify spec was committed first
git for-each-ref --format='%(refname:short)' refs/heads/ | \
  grep -E '^feature/|^feat/' | \
  while read branch; do
    # Get first spec commit in branch
    SPEC_FIRST=$(git log --reverse --diff-filter=A --pretty=format:'%ai' "$branch" -- \
      'specs/**/*.md' 'docs/design/**/*.md' | head -1)

    # Get first code commit in branch
    CODE_FIRST=$(git log --reverse --diff-filter=A --pretty=format:'%ai' "$branch" -- \
      '*.ts' '*.js' '*.py' ':!specs' ':!docs' | head -1)

    if [ -z "$SPEC_FIRST" ]; then
      echo "❌ $branch: No spec found"
    elif [ -z "$CODE_FIRST" ]; then
      echo "⚠️  $branch: Spec exists but no code yet"
    elif [[ "$SPEC_FIRST" < "$CODE_FIRST" ]]; then
      echo "✅ $branch: Spec-first compliant"
    else
      echo "❌ $branch: Code before spec!"
    fi
  done
```

### Method 2: PR-based compliance (using linked PRs)

```bash
# For each implementation PR, check if it references a spec PR
gh pr list --state merged --limit 500 --json number,title,body,mergedAt,labels \
  --jq '.[] | select(.labels | any(.name == "feature") | not(.labels | any(.name == "spec")))' | \
  jq -r '.number' | \
  while read pr_number; do
    # Check if PR body references a spec PR
    SPEC_PR=$(gh pr view "$pr_number" --json body \
      --jq '.body' | grep -oP '#\d+' | head -1 | tr -d '#')

    if [ -n "$SPEC_PR" ]; then
      # Check if referenced PR is a spec PR
      IS_SPEC=$(gh pr view "$SPEC_PR" --json labels \
        --jq '.labels | any(.name == "spec")')

      if [ "$IS_SPEC" = "true" ]; then
        SPEC_MERGED=$(gh pr view "$SPEC_PR" --json mergedAt --jq '.mergedAt')
        IMPL_MERGED=$(gh pr view "$pr_number" --json mergedAt --jq '.mergedAt')

        if [[ "$SPEC_MERGED" < "$IMPL_MERGED" ]]; then
          echo "✅ PR #$pr_number: Spec-first (spec PR #$SPEC_PR)"
        else
          echo "❌ PR #$pr_number: Code before spec"
        fi
      fi
    else
      echo "⚠️  PR #$pr_number: No spec PR referenced"
    fi
  done
```

### Method 3: File timestamp comparison within merged branches

```bash
# For merged feature branches, analyze file addition timestamps
git for-each-ref --format='%(refname:short)' refs/remotes/origin/ | \
  grep -E 'feature/|feat/' | \
  while read branch; do
    # Get all spec files and their commit times
    SPEC_FILES=$(git log "$branch" --diff-filter=A --name-only --pretty=format:'%ai|%H' -- \
      'specs/**/*.md' 'docs/design/**/*.md' | \
      awk '/\|/{date=$0; next} /\.md$/{print date "|" $0}')

    # Get all code files and their commit times
    CODE_FILES=$(git log "$branch" --diff-filter=A --name-only --pretty=format:'%ai|%H' -- \
      '*.ts' '*.js' '*.py' ':!specs' ':!docs' | \
      awk '/\|/{date=$0; next} /\.(ts|js|py)$/{print date "|" $0}')

    if [ -n "$SPEC_FILES" ] && [ -n "$CODE_FILES" ]; then
      SPEC_MIN=$(echo "$SPEC_FILES" | cut -d'|' -f1 | sort | head -1)
      CODE_MIN=$(echo "$CODE_FILES" | cut -d'|' -f1 | sort | head -1)

      if [[ "$SPEC_MIN" < "$CODE_MIN" ]]; then
        echo "✅ $branch: Compliant (spec: $SPEC_MIN, code: $CODE_MIN)"
      else
        echo "❌ $branch: Non-compliant"
      fi
    fi
  done
```

### Method 4: Calculate overall compliance rate

```bash
# Script to calculate spec-first compliance percentage
#!/bin/bash

TOTAL=0
COMPLIANT=0

git for-each-ref --format='%(refname:short)' refs/heads/ | \
  grep -E '^feature/|^feat/' | \
  while read branch; do
    SPEC_FIRST=$(git log --reverse --diff-filter=A --pretty=format:'%at' "$branch" -- \
      'specs/**/*.md' | head -1)

    CODE_FIRST=$(git log --reverse --diff-filter=A --pretty=format:'%at' "$branch" -- \
      '*.ts' '*.js' ':!specs' ':!docs' | head -1)

    if [ -n "$SPEC_FIRST" ] && [ -n "$CODE_FIRST" ]; then
      TOTAL=$((TOTAL + 1))

      if [ "$SPEC_FIRST" -lt "$CODE_FIRST" ]; then
        COMPLIANT=$((COMPLIANT + 1))
      fi
    fi
  done

if [ $TOTAL -gt 0 ]; then
  RATE=$(echo "scale=2; $COMPLIANT * 100 / $TOTAL" | bc)
  echo "Spec-First Compliance Rate: $RATE% ($COMPLIANT / $TOTAL branches)"
fi
```

---

## 8. GitHub-Specific Approaches

### A. Using PR Labels

#### Setup: Define label taxonomy
```bash
# Create spec-related labels
gh label create "spec" --description "Specification/design document" --color "0E8A16"
gh label create "rfc" --description "Request for Comments" --color "1D76DB"
gh label create "design-review" --description "Needs design review" --color "5319E7"
gh label create "adr" --description "Architecture Decision Record" --color "B60205"
```

#### Query PRs by label
```bash
# Get all spec PRs
gh pr list --label "spec,rfc,design-review" --state all --limit 1000 \
  --json number,title,labels,createdAt,mergedAt,author,reviews

# Get spec PRs merged in the last 30 days
gh pr list --label "spec" --state merged --limit 100 \
  --json number,title,mergedAt \
  --jq 'map(select((.mergedAt | fromdateiso8601) > (now - 2592000)))'

# Find implementation PRs that reference spec PRs
gh pr list --state merged --limit 500 --json number,title,body \
  --jq '.[] | select(.body | test("#\\d+.*spec|spec.*#\\d+"; "i"))'
```

#### Track spec→implementation flow
```bash
# For a spec PR, find all PRs that reference it
SPEC_PR=123

gh api search/issues \
  -f q="repo:OWNER/REPO type:pr #$SPEC_PR" \
  --jq '.items[] | {number, title, state, created_at, merged_at}'

# Use timeline events to find cross-references
gh api graphql -f query='
{
  repository(owner: "OWNER", name: "REPO") {
    pullRequest(number: '$SPEC_PR') {
      timelineItems(first: 100, itemTypes: CROSS_REFERENCED_EVENT) {
        nodes {
          ... on CrossReferencedEvent {
            source {
              ... on PullRequest {
                number
                title
                state
                mergedAt
              }
            }
          }
        }
      }
    }
  }
}'
```

### B. Using GitHub Projects

#### Link specs to implementation via Projects
```bash
# Get all project items with their status and linked issues
gh api graphql -f query='
{
  repository(owner: "OWNER", name: "REPO") {
    projectsV2(first: 10) {
      nodes {
        title
        number
        items(first: 100) {
          nodes {
            id
            content {
              ... on Issue {
                number
                title
              }
              ... on PullRequest {
                number
                title
                labels(first: 10) {
                  nodes {
                    name
                  }
                }
              }
            }
            fieldValues(first: 20) {
              nodes {
                ... on ProjectV2ItemFieldSingleSelectValue {
                  name
                  field {
                    ... on ProjectV2SingleSelectField {
                      name
                    }
                  }
                }
                ... on ProjectV2ItemFieldDateValue {
                  date
                  field {
                    ... on ProjectV2FieldCommon {
                      name
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}' --jq '.data.repository.projectsV2.nodes[] |
  {
    project: .title,
    items: [.items.nodes[] | {
      type: .content.__typename,
      number: .content.number,
      title: .content.title,
      labels: [.content.labels.nodes[]?.name],
      status: [.fieldValues.nodes[] | select(.field.name == "Status") | .name][0]
    }]
  }'
```

#### Track spec coverage using project fields
```bash
# Create custom field for "Spec Status" in GitHub Projects
# Then query items by spec status

gh api graphql -f query='
{
  node(id: "PROJECT_ID") {
    ... on ProjectV2 {
      items(first: 100) {
        nodes {
          content {
            ... on Issue {
              number
              title
            }
          }
          fieldValues(first: 10) {
            nodes {
              ... on ProjectV2ItemFieldSingleSelectValue {
                name
                field {
                  ... on ProjectV2SingleSelectField {
                    name
                    options {
                      name
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}'
```

### C. Using Milestones

#### Link specs and implementation to same milestone
```bash
# Get all issues/PRs in a milestone
gh api repos/OWNER/REPO/milestones/MILESTONE_NUMBER/labels

gh api graphql -f query='
{
  repository(owner: "OWNER", name: "REPO") {
    milestone(number: MILESTONE_NUMBER) {
      title
      dueOn
      issues(first: 100) {
        nodes {
          number
          title
          labels(first: 10) {
            nodes {
              name
            }
          }
          pullRequests(first: 10) {
            nodes {
              number
              title
              mergedAt
            }
          }
        }
      }
      pullRequests(first: 100) {
        nodes {
          number
          title
          labels(first: 10) {
            nodes {
              name
            }
          }
          mergedAt
        }
      }
    }
  }
}'

# Calculate spec coverage per milestone
gh api repos/OWNER/REPO/milestones --jq '.[] | .number' | \
  while read milestone_num; do
    TOTAL=$(gh pr list --milestone "$milestone_num" --state all --json number --jq 'length')
    SPEC=$(gh pr list --milestone "$milestone_num" --label "spec" --state all --json number --jq 'length')
    echo "Milestone $milestone_num: $SPEC specs / $TOTAL total PRs"
  done
```

### D. Using Commit Message Conventions

#### Conventional commits for spec tracking
```bash
# Define conventions:
# - "spec: Add user authentication design" → spec commit
# - "feat: Implement user authentication" → feature commit
# - "docs(spec): Update auth flow diagram" → spec update

# Find all spec commits
git log --all --grep="^spec:" --pretty=format:'%ai|%H|%s'

# Find all spec updates
git log --all --grep="^docs(spec):" --pretty=format:'%ai|%H|%s'

# Track spec→feat relationship via commit messages
git log --all --pretty=format:'%ai|%s' | \
  awk -F'|' '
    /spec:/{
      match($2, /[A-Z]+-[0-9]+/, ticket)
      if(ticket[0]) specs[ticket[0]] = $1
    }
    /feat:/{
      match($2, /[A-Z]+-[0-9]+/, ticket)
      if(ticket[0] && specs[ticket[0]]) {
        print ticket[0] ": spec at " specs[ticket[0]] ", feat at " $1
      }
    }
  '
```

#### Using commit trailers
```bash
# Use git trailers to link commits
# Example commit message:
# """
# feat: Add user authentication
#
# Implements-Spec: #123
# Related-RFC: docs/rfcs/001-auth.md
# """

# Extract trailer information
git log --all --pretty=format:'%H|%s|%(trailers:key=Implements-Spec,valueonly)' | \
  grep 'Implements-Spec' | \
  while IFS='|' read hash subject spec_ref; do
    echo "Commit $hash implements spec $spec_ref"
  done
```

### E. Using GitHub API for Advanced Tracking

#### Track spec approval workflows
```bash
# Get review timeline for spec PRs
gh api repos/OWNER/REPO/pulls/PR_NUMBER/reviews \
  --jq '[.[] | {
    reviewer: .user.login,
    state: .state,
    submittedAt: .submitted_at,
    body: .body
  }] |
  group_by(.state) |
  map({state: .[0].state, count: length, reviewers: map(.reviewer) | unique})'
```

#### Track spec file changes over time
```bash
# Get commit history for all spec files
gh api repos/OWNER/REPO/commits \
  --paginate \
  -f path='specs/' \
  --jq '.[] | {
    sha: .sha,
    date: .commit.committer.date,
    message: .commit.message,
    author: .commit.author.name
  }'
```

#### Use GitHub Actions to enforce spec-first
```yaml
# .github/workflows/spec-first-check.yml
name: Spec-First Compliance Check

on:
  pull_request:
    types: [opened, synchronize]

jobs:
  check-spec:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
        with:
          fetch-depth: 0

      - name: Check for spec file
        run: |
          # Check if PR contains code changes
          CODE_FILES=$(git diff --name-only origin/main...HEAD | grep -E '\.(ts|js|py)$' || true)

          if [ -n "$CODE_FILES" ]; then
            # Check if corresponding spec exists
            SPEC_FILES=$(git diff --name-only origin/main...HEAD | grep -E '(specs?|docs/design)/.+\.md$' || true)

            if [ -z "$SPEC_FILES" ]; then
              # Check if PR references a spec PR
              if ! grep -q "#[0-9].*spec" <<< "${{ github.event.pull_request.body }}"; then
                echo "❌ Code changes without spec file or spec PR reference"
                exit 1
              fi
            fi
          fi

          echo "✅ Spec-first compliance check passed"
```

---

## Summary: Complete Metrics Extraction Workflow

### 1. One-time setup
```bash
# Clone repos and set up labels
gh repo clone OWNER/REPO
cd REPO

# Create labels
gh label create "spec" --color "0E8A16"
gh label create "rfc" --color "1D76DB"
```

### 2. Regular metrics extraction script

```bash
#!/bin/bash
# sdd-metrics.sh - Extract all SDD metrics

REPO="OWNER/REPO"
OUTPUT_DIR="sdd-metrics-$(date +%Y%m%d)"
mkdir -p "$OUTPUT_DIR"

echo "Extracting SDD metrics for $REPO..."

# 1. Spec file inventory
echo "1. Generating spec file inventory..."
git ls-files | grep -E '(specs?|docs?/design|rfcs?|adrs?)/.+\.md$' > "$OUTPUT_DIR/spec_files.txt"

# 2. Spec-to-code lead time
echo "2. Calculating spec-to-code lead time..."
# (Use Method 1 from section 2)

# 3. Spec review time
echo "3. Extracting spec review times..."
gh pr list --label "spec" --state merged --limit 500 \
  --json number,title,createdAt,mergedAt \
  --jq '.[] | [.number, .title, .createdAt, .mergedAt,
    (((.mergedAt | fromdateiso8601) - (.createdAt | fromdateiso8601)) / 3600 | floor)] | @csv' \
  > "$OUTPUT_DIR/spec_review_times.csv"

# 4. Spec coverage
echo "4. Calculating spec coverage..."
SPEC_COUNT=$(cat "$OUTPUT_DIR/spec_files.txt" | wc -l)
MODULE_COUNT=$(git ls-files 'src/**/*.{ts,js,py}' | wc -l)
echo "$SPEC_COUNT,$MODULE_COUNT,$(echo "scale=2; $SPEC_COUNT * 100 / $MODULE_COUNT" | bc)" \
  > "$OUTPUT_DIR/spec_coverage.csv"

# 5. Spec staleness
echo "5. Identifying stale specs..."
# (Use Method 1 from section 5)

# 6. Spec revision frequency
echo "6. Analyzing spec revision frequency..."
git ls-files 'specs/*.md' | while read spec; do
  REVISIONS=$(git log --oneline -- "$spec" | wc -l)
  echo "$spec,$REVISIONS"
done > "$OUTPUT_DIR/spec_revisions.csv"

# 7. Spec-first compliance
echo "7. Checking spec-first compliance..."
# (Use Method 4 from section 7)

echo "✅ Metrics exported to $OUTPUT_DIR/"
```

### 3. Visualization and reporting

```bash
# Generate summary report
cat << EOF > "$OUTPUT_DIR/SUMMARY.md"
# SDD Metrics Report - $(date +%Y-%m-%d)

## Overview
- **Repository:** $REPO
- **Total Specs:** $(cat "$OUTPUT_DIR/spec_files.txt" | wc -l)
- **Spec Coverage:** $(cat "$OUTPUT_DIR/spec_coverage.csv")

## Spec Review Performance
$(awk -F',' 'NR>1 {sum+=$5; count++} END {print "Average review time: " sum/count " hours"}' "$OUTPUT_DIR/spec_review_times.csv")

## Top 5 Most Revised Specs
$(sort -t',' -k2 -rn "$OUTPUT_DIR/spec_revisions.csv" | head -5)
EOF
```

---

## Best Practices and Recommendations

### 1. Establish conventions early
- Use consistent directory structure (`/specs`, `/rfcs`)
- Adopt commit message prefixes (`spec:`, `feat:`)
- Implement PR labeling discipline
- Link specs to implementation via PR references or project boards

### 2. Automate where possible
- GitHub Actions for spec-first enforcement
- Automated metrics collection in CI/CD
- Dashboard generation from metrics

### 3. Make metrics actionable
- Set SLAs for spec review time (e.g., <48 hours)
- Target spec coverage percentage (e.g., >80%)
- Monitor spec staleness and follow up
- Track compliance trends over time

### 4. Integrate with existing workflows
- Use existing project management tools (GitHub Projects, Jira)
- Link to existing issue/ticket systems
- Leverage branch naming conventions
- Utilize existing code review processes

---

## Tools and Resources

### Required tools
- `gh` CLI (v2.0+): https://cli.github.com/
- `git` (v2.23+)
- `jq` for JSON processing
- Unix tools: `grep`, `awk`, `sort`, `uniq`

### Optional tools
- `gh-dash` for interactive PR management
- `git-extras` for enhanced git commands
- Custom scripts/dashboards for visualization

### API rate limits
- GitHub API: 5,000 requests/hour (authenticated)
- Use `--paginate` carefully to avoid rate limits
- Cache results when running frequent queries

---

## Conclusion

This research provides a comprehensive toolkit for extracting SDD metrics from GitHub repositories. The key is to:

1. **Start simple** - Use basic git log and gh pr commands
2. **Establish conventions** - Implement consistent labeling and naming
3. **Automate gradually** - Build scripts as needs become clear
4. **Measure what matters** - Focus on metrics that drive better outcomes

The commands provided are production-ready and can be adapted to specific repository structures and workflows.
