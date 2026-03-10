**Delivery Speed Metrics Framework**

Engineering Leadership • Cross-Venture Benchmarking

Reporting Period: Monthly

**Key Relationship**

**PR Lead Time \= Coding Time \+ PR Cycle Time**When Lead Time spikes, decompose into these two components to identify whether the bottleneck is in development or review.

**1\. PR Lead Time**

**Measures:** First Commit to Merge

| Description | Total elapsed time from the first commit in a pull request to when the PR is merged into the target branch. |
| :---- | :---- |
| **Formula** | PR Lead Time \= Merge Timestamp – First Commit Timestamp |
| **Reporting** | Median and P90 values per month, trended over rolling 3 months. |
| **Why It Matters** | Primary indicator of overall code delivery speed. Captures the full developer-to-merge lifecycle. |
| **Notes** | PR Lead Time \= Coding Time \+ PR Cycle Time. When this spikes, decompose to identify bottleneck. |

**2\. PR Cycle Time**

**Measures:** PR Creation to Merge

| Description | Elapsed time from pull request creation (opened for review) to merge. |
| :---- | :---- |
| **Formula** | PR Cycle Time \= Merge Timestamp – PR Created Timestamp |
| **Reporting** | Median and P90 values per month. |
| **Why It Matters** | Measures code review and merge efficiency. Long cycle times indicate review bottlenecks, reviewer availability issues, or unclear PR descriptions. |
| **Notes** | Exclude weekends and non-working hours for a more accurate measure of active review time. |

**3\. Coding Time**

**Measures:** First Commit to PR Creation

| Description | Elapsed time from the first commit on a branch to when the pull request is created. |
| :---- | :---- |
| **Formula** | Coding Time \= PR Created Timestamp – First Commit Timestamp |
| **Reporting** | Median and P90 values per month. |
| **Why It Matters** | Captures time spent in development before code enters review. Long coding times may signal unclear requirements, overly large tasks, blocked developers, or excessive context switching. |
| **Notes** | This is the hidden portion of delivery time. Often the largest contributor to PR Lead Time. |

**4\. Review Iterations**

**Measures:** Number of review cycles per PR

| Description | Count of review rounds a PR goes through before approval. A new iteration begins each time the author pushes changes after receiving reviewer feedback. |
| :---- | :---- |
| **Formula** | Review Iterations \= Count of (review feedback \+ author update) cycles per PR |
| **Reporting** | Average and distribution per month. |
| **Why It Matters** | High iteration counts suggest unclear requirements, insufficient design discussions, code quality issues, or misaligned expectations between author and reviewer. |
| **Notes** | Target: 80% of PRs approved within 2 iterations or fewer. |

**5\. PR Approval Rate (First Pass)**

**Measures:** Percentage of PRs approved on first review

| Description | Proportion of pull requests that receive approval on the first review cycle without requiring any code changes. |
| :---- | :---- |
| **Formula** | First Pass Approval Rate \= (PRs Approved on First Review / Total PRs Reviewed) × 100 |
| **Reporting** | Monthly percentage. |
| **Why It Matters** | Indicates alignment between authors and reviewers on code standards, design patterns, and requirements clarity. Low rates slow delivery and increase review burden. |
| **Notes** | Cosmetic or stylistic change requests (e.g., formatting) should still count as requiring changes. |

**6\. Production Deployment Frequency**

**Measures:** Successful deployments to production per month

| Description | Count of successful deployments to the production environment within the monthly reporting period. |
| :---- | :---- |
| **Formula** | Deployment Frequency \= Count of successful production deployments in the month |
| **Reporting** | Total count per month. Also report as deployments per engineer for cross-venture comparison. |
| **Why It Matters** | Higher frequency indicates smaller batch sizes, greater automation maturity, and faster value delivery to end users. One of the four DORA metrics. |
| **Notes** | Only count deployments that reach production successfully. Exclude staging or pre-production deployments. |

**7\. Time Between Deployments**

**Measures:** Average interval between consecutive deployments

| Description | Mean elapsed time between consecutive successful production deployments within the month. |
| :---- | :---- |
| **Formula** | Time Between Deployments \= Sum of intervals between consecutive deployments / (Number of deployments – 1\) |
| **Reporting** | Average and median per month. |
| **Why It Matters** | Complements Deployment Frequency by showing regularity. A venture deploying 20 times but all in one week has a different profile than one deploying steadily throughout the month. |
| **Notes** | Large standard deviation indicates inconsistent deployment cadence. |

**8\. PR Throughput**

**Measures:** PRs merged per month

| Description | Total number of pull requests merged into target branches during the monthly reporting period. |
| :---- | :---- |
| **Formula** | PR Throughput \= Count of merged PRs in the month |
| **Reporting** | Total count per month. Normalize as PRs per engineer for cross-venture benchmarking. |
| **Why It Matters** | Indicates team velocity and delivery capacity. When combined with PR Size Distribution, provides context on whether throughput reflects meaningful work. |
| **Notes** | Automated or bot-generated PRs (e.g., dependency updates) should be tracked separately. |

**9\. PR Size Distribution**

**Measures:** Distribution of PR sizes (lines and files changed)

| Description | Statistical distribution of pull request sizes measured by lines of code changed (additions \+ deletions) and number of files modified. |
| :---- | :---- |
| **Formula** | Categorize PRs: Small (\<100 lines), Medium (100–400 lines), Large (400–1000 lines), Extra Large (\>1000 lines) |
| **Reporting** | Monthly distribution as percentage in each size category. Include median lines changed. |
| **Why It Matters** | Smaller PRs correlate with faster reviews, fewer defects, and higher first-pass approval rates. Persistent large PRs indicate opportunities to improve task decomposition. |
| **Notes** | Track the percentage of Extra Large PRs as a process health indicator. Target: \<10% of PRs in XL category. |

**10\. Deployment Failure Rate**

**Measures:** Percentage of deployments that fail or require rollback

| Description | Proportion of production deployments that result in failure, require rollback, or trigger an immediate hotfix within 24 hours of deployment. |
| :---- | :---- |
| **Formula** | Failure Rate \= (Failed Deployments \+ Rollbacks \+ Immediate Hotfixes) / Total Deployments × 100 |
| **Reporting** | Monthly percentage. |
| **Why It Matters** | Indicates deployment pipeline reliability and release quality. High failure rates erode trust in the deployment process and slow down future releases due to risk aversion. |
| **Notes** | Define clear criteria for what constitutes a failure. Include deployments requiring rollback or hotfix within 24 hours. |

*Document prepared for engineering leadership cross-venture benchmarking.*