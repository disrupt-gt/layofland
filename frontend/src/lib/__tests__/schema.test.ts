import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

const DB_INIT_DIR = join(__dirname, '..', '..', '..', '..', 'db', 'init');

describe('database schema files', () => {
  const schemaSQL = readFileSync(join(DB_INIT_DIR, '001-schema.sql'), 'utf-8');
  const targetsSQL = readFileSync(join(DB_INIT_DIR, '002-targets.sql'), 'utf-8');
  const seedSQL = readFileSync(join(DB_INIT_DIR, '003-dev-seed.sql'), 'utf-8');

  it('001-schema.sql creates all required tables', () => {
    const expectedTables = [
      'ventures',
      'repos',
      'analysis_runs',
      'repo_snapshots',
      'maturity_sub_scores',
      'venture_snapshots',
      'technology_inventory',
      'targets',
      'venture_target_overrides',
      'recommendations',
      'recommendation_repos',
      'uploads',
      'survey_responses',
      'annotations',
      'audit_log',
      'engineers',
      'engineer_scores',
      'engineer_badges',
      'badge_definitions',
    ];

    for (const table of expectedTables) {
      expect(schemaSQL).toContain(`CREATE TABLE ${table}`);
    }
  });

  it('001-schema.sql creates all required indexes', () => {
    const expectedIndexes = [
      'idx_repo_snapshots_run',
      'idx_repo_snapshots_repo',
      'idx_venture_snapshots_run',
      'idx_analysis_runs_date',
      'idx_recommendations_status',
      'idx_repos_venture',
      'idx_uploads_venture',
      'idx_annotations_entity',
      'idx_repo_snapshots_data_gin',
    ];

    for (const index of expectedIndexes) {
      expect(schemaSQL).toContain(`CREATE INDEX ${index}`);
    }
  });

  it('001-schema.sql includes delivery speed columns in repo_snapshots', () => {
    const speedColumns = [
      'pr_lead_time_median_hrs',
      'pr_cycle_time_median_hrs',
      'coding_time_median_hrs',
      'review_iterations_avg',
      'first_pass_approval_pct',
      'deployment_frequency',
      'pr_throughput',
      'pr_size_pct_xl',
      'deployment_failure_pct',
    ];

    for (const col of speedColumns) {
      expect(schemaSQL).toContain(col);
    }
  });

  it('002-targets.sql seeds maturity, process, speed, and technology targets', () => {
    expect(targetsSQL).toContain('maturity_scores.total_score');
    expect(targetsSQL).toContain('contributor_metrics.bus_factor');
    expect(targetsSQL).toContain('delivery_speed_metrics.pr_lead_time_median_hrs');
    expect(targetsSQL).toContain('developer_tools.databases_storage.primary_databases');
  });

  it('002-targets.sql seeds badge definitions', () => {
    expect(targetsSQL).toContain('speed_demon');
    expect(targetsSQL).toContain('quality_first');
    expect(targetsSQL).toContain('triple_threat');
    expect(targetsSQL).toContain('ai_pioneer');
  });

  it('003-dev-seed.sql creates 3 ventures with repos', () => {
    expect(seedSQL).toContain("'Vettio'");
    expect(seedSQL).toContain("'Wellows'");
    expect(seedSQL).toContain("'Disrupt Platform'");
    // 4 repos
    expect(seedSQL).toContain('vettio-arg-backend');
    expect(seedSQL).toContain('vettio-arg-frontend');
    expect(seedSQL).toContain('wellows-backend');
    expect(seedSQL).toContain('disrupt-platform');
  });

  it('003-dev-seed.sql creates 2 analysis runs', () => {
    expect(seedSQL).toContain("'2026-01-15'");
    expect(seedSQL).toContain("'2026-02-15'");
  });

  it('003-dev-seed.sql includes venture snapshots with deltas', () => {
    expect(seedSQL).toContain('delta_score_total');
    expect(seedSQL).toContain('prev_score_total');
    expect(seedSQL).toContain('prev_classification');
  });

  it('003-dev-seed.sql includes recommendations', () => {
    expect(seedSQL).toContain('No secrets management');
    expect(seedSQL).toContain('No AI observability');
    expect(seedSQL).toContain('Bus factor = 1');
  });
});
