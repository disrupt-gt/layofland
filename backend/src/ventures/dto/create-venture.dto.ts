import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateVentureDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  github_org!: string;

  @IsString()
  @IsOptional()
  slug?: string;
}
