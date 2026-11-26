import {Transform,Type} from 'class-transformer';
import {IsIn,IsInt,IsOptional,IsString,IsUUID,Max,MaxLength,Min,MinLength} from 'class-validator';
import {ApiProperty,ApiPropertyOptional} from '@nestjs/swagger';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
const roles=['team_lead','team_member','technical_expert','alternate'] as const;
export class FoodSafetyTeamQuery {
  @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
}
export class FoodSafetyEligibleMembersQuery extends FoodSafetyTeamQuery {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) search?:string;
}
export class CreateFoodSafetyTeamMemberDto {
  @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
  @ApiProperty({format:'uuid'}) @IsUUID() memberId!:string;
  @ApiProperty({enum:roles}) @IsIn(roles) role!:(typeof roles)[number];
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) expertise?:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) responsibilities!:string;
}
export class UpdateFoodSafetyTeamMemberDto {
  @ApiProperty({minimum:1}) @Type(()=>Number) @IsInt() @Min(1) @Max(100000) expectedVersion!:number;
  @ApiProperty({enum:roles}) @IsIn(roles) role!:(typeof roles)[number];
  @ApiProperty({enum:['active','inactive']}) @IsIn(['active','inactive']) status!:'active'|'inactive';
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) expertise?:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) responsibilities!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) changeReason!:string;
}
