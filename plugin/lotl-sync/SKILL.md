---
name: lotl-sync
description: Sync engineering speed metrics from GitHub to the LOTL Speed Dashboard. Fetches PRs, deployments, and computes coding time, cycle time, and lead time for your venture's repos.
---

# /lotl-sync — LOTL Speed Dashboard Data Sync

You are syncing engineering speed metrics from GitHub to the LOTL Speed Dashboard backend. Follow these steps carefully and report progress to the user.

---

## Step 1: Read Config

Check if a `.lotl-config.json` file exists in the current repository root.

```bash
cat .lotl-config.json 2>/dev/null
```

If the file exists, read these fields:
- `venture` — venture name (e.g. "Vettio")
- `github_org` — GitHub organization (e.g. "vettio-ai")
- `api_endpoint` — backend API URL (e.g. "https://lotl.example.com/api")
- `api_key` — venture API key (starts with `lotl_`)
- `repos` — array of "owner/repo" strings to sync

If the file does NOT exist, ask the user for:
1. **Venture name** (human-readable, e.g. "Vettio")
2. **GitHub org** (e.g. "vettio-ai")
3. **API endpoint** (e.g. "https://lotl.example.com/api" or "http://localhost:4000/api")
4. **Repos to sync** — ask if they want to sync all org repos or specific ones

Then proceed to Step 2 (Registration) if no `api_key` is present.

If `api_key` IS present, skip to Step 3.

---

## Step 2: Register Venture (First-Time Setup)

Register the venture with the backend to get an API key. First, discover repos if not specified:

```bash
# Fetch all non-fork, non-archived repos in the org
gh api --paginate "/orgs/{ORG}/repos?type=sources&per_page=100" --jq '.[].full_name'
```

Let the user confirm which repos to include. Then register:

```bash
curl -s -X POST "{API_ENDPOINT}/ventures/register" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "{VENTURE_NAME}",
    "github_org": "{GITHUB_ORG}",
    "repos": [
      {
        "github_owner": "{OWNER}",
        "github_repo": "{REPO}",
        "repo_url": "https://github.com/{OWNER}/{REPO}"
      }
    ]
  }'
```

The response returns:
```json
{
  "venture_id": "uuid",
  "slug": "venture-slug",
  "api_key": "lotl_...",
  "repos_created": 2
}
```

Save the API key. Write the `.lotl-config.json` file:

```bash
cat > .lotl-config.json << 'CONFIGEOF'
{
  "venture": "{VENTURE_NAME}",
  "github_org": "{GITHUB_ORG}",
  "api_endpoint": "{API_ENDPOINT}",
  "api_key": "{API_KEY_FROM_RESPONSE}",
  "repos": [
    "{OWNER}/{REPO1}",
    "{OWNER}/{REPO2}"
  ]
}
CONFIGEOF
```

Tell the user: "Venture registered! API key saved to `.lotl-config.json`. Add this file to `.gitignore` to keep your API key private."

---

## Step 3: Fetch Engineers (Org Members)

Fetch all members of the GitHub organization:

```bash
gh api --paginate "/orgs/{ORG}/members?per_page=100" \
  --jq '.[] | {github_username: .login, avatar_url: .avatar_url}'
```

Store the list of engineers. Each engineer object:
```json
{
  "github_username": "username",
  "display_name": null,
  "avatar_url": "https://avatars.githubusercontent.com/u/..."
}
```

Note: `display_name` is not available from the members endpoint. Set it to `null` — the dashboard will display the GitHub username.

Tell the user: "Found {N} org members."

---

## Step 4: Fetch Merged PRs (Last 90 Days)

For EACH repo in the config, fetch merged pull requests from the last 90 days.

Calculate the date 90 days ago:

```bash
date -u -v-90d '+%Y-%m-%dT%H:%M:%SZ' 2>/dev/null || date -u -d '90 days ago' '+%Y-%m-%dT%H:%M:%SZ'
```

Fetch merged PRs using GitHub's search API (handles pagination automatically):

```bash
gh api --paginate "search/issues?q=repo:{OWNER}/{REPO}+is:pr+is:merged+merged:>={SINCE_DATE}&sort=updated&order=desc&per_page=100" \
  --jq '.items[] | {
    number: .number,
    user_login: .user.login,
    created_at: .created_at,
    pull_request_merged_at: .pull_request.merged_at
  }'
```

Alternatively, use the pulls endpoint with state=closed and filter for merged:

```bash
gh api --paginate "/repos/{OWNER}/{REPO}/pulls?state=closed&sort=updated&direction=desc&per_page=100" \
  --jq '[.[] | select(.merged_at != null and .merged_at >= "{SINCE_DATE}")] | .[] | {
    number: .number,
    user_login: .user.login,
    created_at: .created_at,
    merged_at: .merged_at,
    additions: .additions,
    deletions: .deletions
  }'
```

**Important**: The pulls endpoint returns additions/deletions directly. Use this endpoint.

**Pagination note**: `--paginate` follows GitHub's `Link` headers automatically. If a repo has many closed PRs, stop paginating once you see PRs with `updated_at` older than the 90-day window (the API returns them sorted by `updated_at` desc).

For each repo, tell the user: "Fetched {N} merged PRs from {OWNER}/{REPO}."

---

## Step 5: Fetch First Commit Per PR

For each merged PR, fetch its commits to determine the first commit timestamp (needed for coding_time calculation):

```bash
gh api "/repos/{OWNER}/{REPO}/pulls/{PR_NUMBER}/commits?per_page=1" \
  --jq '.[0].commit.committer.date'
```

This gets the first commit's date (commits are returned in chronological order — oldest first).

**Performance note**: This makes one API call per PR. For repos with many PRs, this can be slow. Process in batches and tell the user progress: "Fetching commit data: {N}/{TOTAL} PRs..."

If the commits endpoint returns an empty array (rare), set `first_commit_at` to `null` — coding_time will be null for that PR.

---

## Step 6: Fetch Releases/Deployments

For each repo, fetch releases (used as deployment proxy):

```bash
gh api --paginate "/repos/{OWNER}/{REPO}/releases?per_page=100" \
  --jq '[.[] | select(.published_at >= "{SINCE_DATE}")] | .[] | {
    tag_name: .tag_name,
    published_at: .published_at
  }'
```

Each release becomes a deployment entry:
```json
{
  "repo": "{OWNER}/{REPO}",
  "deployed_at": "{published_at}",
  "release_tag": "{tag_name}",
  "deploy_type": "release"
}
```

If a repo uses tags instead of releases, also check tags:

```bash
gh api --paginate "/repos/{OWNER}/{REPO}/tags?per_page=100" \
  --jq '.[].name'
```

For tags, you'd need to fetch the commit date for each tag to determine `deployed_at`. Only do this if the repo has zero releases — most repos use releases.

Tell the user: "Found {N} releases/deployments across all repos."

---

## Step 7: Compute Metrics

For each merged PR, compute the three time metrics:

### Coding Time (hours)
Time from first commit to PR creation:
```
coding_time_hrs = (pr_created_at - first_commit_at) / 3600000
```
- If `first_commit_at` is null or after `pr_created_at`, set to `null`
- Round to 2 decimal places

### Cycle Time (hours)
Time from PR creation to merge:
```
cycle_time_hrs = (pr_merged_at - pr_created_at) / 3600000
```
- Always available for merged PRs
- Round to 2 decimal places

### Lead Time (hours)
Time from first commit to merge:
```
lead_time_hrs = (pr_merged_at - first_commit_at) / 3600000
```
- If `first_commit_at` is null, set to `null`
- Should equal `coding_time_hrs + cycle_time_hrs` (approximately)
- Round to 2 decimal places

### Negative/Zero Values
- If a computed time is negative (e.g., force-pushed commits after PR creation), set to `0`
- If a computed time is unreasonably large (> 2160 hours = 90 days), set to `null` — likely a data issue

Tell the user a summary: "Computed metrics for {N} PRs. Average coding time: {X}h, Average cycle time: {Y}h."

---

## Step 8: Assemble and POST Payload

Build the ingestion payload and POST to the backend:

```bash
curl -s -X POST "{API_ENDPOINT}/ingest" \
  -H "Content-Type: application/json" \
  -H "x-api-key: {API_KEY}" \
  -d @- << 'PAYLOAD_EOF'
{
  "venture_slug": "{VENTURE_SLUG}",
  "synced_at": "{CURRENT_ISO_TIMESTAMP}",
  "triggered_by": "{CURRENT_USER}",
  "repos": [
    {
      "github_owner": "{OWNER}",
      "github_repo": "{REPO}",
      "repo_url": "https://github.com/{OWNER}/{REPO}"
    }
  ],
  "engineers": [
    {
      "github_username": "{USERNAME}",
      "display_name": null,
      "avatar_url": "{AVATAR_URL}"
    }
  ],
  "pr_metrics": [
    {
      "repo": "{OWNER}/{REPO}",
      "github_pr_number": 42,
      "author_github_username": "{USERNAME}",
      "first_commit_at": "2026-01-15T10:00:00Z",
      "pr_created_at": "2026-01-16T14:00:00Z",
      "pr_merged_at": "2026-01-17T09:00:00Z",
      "coding_time_hrs": 28.0,
      "cycle_time_hrs": 19.0,
      "lead_time_hrs": 47.0,
      "additions": 150,
      "deletions": 30
    }
  ],
  "deployments": [
    {
      "repo": "{OWNER}/{REPO}",
      "deployed_at": "2026-01-17T10:00:00Z",
      "release_tag": "v1.2.0",
      "deploy_type": "release"
    }
  ]
}
PAYLOAD_EOF
```

**Important implementation notes:**
- The payload can be large. For repos with 100+ PRs, use a temp file:
  ```bash
  # Write payload to temp file
  echo '{...}' > /tmp/lotl-payload.json
  # POST from file
  curl -s -X POST "{API_ENDPOINT}/ingest" \
    -H "Content-Type: application/json" \
    -H "x-api-key: {API_KEY}" \
    -d @/tmp/lotl-payload.json
  # Clean up
  rm /tmp/lotl-payload.json
  ```
- The `venture_slug` is derived from the venture name (lowercase, hyphens for spaces)
- `triggered_by` should be the current user's GitHub username or system user
- Get the current ISO timestamp: `date -u '+%Y-%m-%dT%H:%M:%SZ'`

The response will be:
```json
{
  "sync_run_id": "uuid",
  "status": "completed",
  "pr_count": 42,
  "deploy_count": 5,
  "scores_computed": true
}
```

Tell the user the results:
- "Sync complete! Sent {pr_count} PRs and {deploy_count} deployments."
- "Monthly scores have been computed." (if `scores_computed` is true)
- "View the dashboard at {API_ENDPOINT without /api}/ventures/{slug}"

---

## Error Handling

- **`gh` not installed**: Tell the user to install GitHub CLI: `brew install gh` or see https://cli.github.com
- **`gh` not authenticated**: Tell the user to run `gh auth login`
- **API endpoint unreachable**: Check if the backend is running. If using localhost, ensure `docker compose up` is running.
- **401 from /api/ingest**: API key is invalid or expired. Ask the user to re-register or check `.lotl-config.json`.
- **422 from /api/ingest**: Payload validation failed. Check the error message in the response body.
- **Rate limiting from GitHub API**: GitHub allows 5000 requests/hour for authenticated users. If rate-limited, tell the user to wait and try again.

To check rate limit status:
```bash
gh api /rate_limit --jq '.rate | "Remaining: \(.remaining)/\(.limit), Resets: \(.reset | todate)"'
```

---

## Summary Output

At the end of a successful sync, show the user:

```
LOTL Sync Complete
  Venture:      {VENTURE_NAME}
  Repos synced:  {N}
  Engineers:     {N}
  PRs sent:      {N}
  Deployments:   {N}
  Scores:        {computed/skipped}
  Dashboard:     {URL}
```
