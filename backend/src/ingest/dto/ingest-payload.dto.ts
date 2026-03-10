import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  ValidateNested,
  IsInt,
  IsNumber,
  IsIn,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';

export class IngestRepoDto {
  @IsString()
  @IsNotEmpty()
  github_owner!: string;

  @IsString()
  @IsNotEmpty()
  github_repo!: string;

  @IsString()
  @IsNotEmpty()
  repo_url!: string;
}

export class IngestEngineerDto {
  @IsString()
  @IsNotEmpty()
  github_username!: string;

  @IsString()
  @IsOptional()
  display_name?: string;

  @IsString()
  @IsOptional()
  avatar_url?: string;
}

export class IngestPrMetricDto {
  @IsString()
  @IsNotEmpty()
  repo!: string;

  @IsInt()
  github_pr_number!: number;

  @IsString()
  @IsNotEmpty()
  author_github_username!: string;

  @IsDateString()
  @IsOptional()
  first_commit_at?: string;

  @IsDateString()
  pr_created_at!: string;

  @IsDateString()
  @IsOptional()
  pr_merged_at?: string;

  @IsNumber()
  @IsOptional()
  coding_time_hrs?: number;

  @IsNumber()
  @IsOptional()
  cycle_time_hrs?: number;

  @IsNumber()
  @IsOptional()
  lead_time_hrs?: number;

  @IsInt()
  @IsOptional()
  additions?: number;

  @IsInt()
  @IsOptional()
  deletions?: number;
}

export class IngestDeploymentDto {
  @IsString()
  @IsNotEmpty()
  repo!: string;

  @IsDateString()
  deployed_at!: string;

  @IsString()
  @IsOptional()
  release_tag?: string;

  @IsOptional()
  @IsIn(['release', 'deployment', 'tag'])
  deploy_type?: 'release' | 'deployment' | 'tag';
}

export class IngestPayloadDto {
  @IsString()
  @IsNotEmpty()
  venture_slug!: string;

  @IsDateString()
  synced_at!: string;

  @IsString()
  @IsOptional()
  triggered_by?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => IngestRepoDto)
  repos!: IngestRepoDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => IngestEngineerDto)
  engineers!: IngestEngineerDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => IngestPrMetricDto)
  pr_metrics!: IngestPrMetricDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => IngestDeploymentDto)
  deployments!: IngestDeploymentDto[];
}

export class RegisterVentureDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  github_org!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => IngestRepoDto)
  repos!: IngestRepoDto[];
}
