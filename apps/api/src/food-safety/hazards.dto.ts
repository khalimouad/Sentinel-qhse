import {Transform,Type} from 'class-transformer';
import {IsDateString,IsIn,IsInt,IsNumber,IsOptional,IsString,IsUUID,Matches,Max,MaxLength,Min,MinLength} from 'class-validator';
import {ApiProperty,ApiPropertyOptional} from '@nestjs/swagger';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
const hazardTypes=['biological','chemical','physical','allergen'] as const;
const controlTypes=['prp','prpo','ccp'] as const;
export class FoodSafetyHazardQuery {
  @ApiProperty({format:'uuid'}) @IsUUID() productId!:string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(200) search='';
  @ApiPropertyOptional({default:100}) @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=100;
  @ApiPropertyOptional({default:0}) @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}
export class FoodSafetyMonitoringQuery {
  @ApiPropertyOptional({default:25}) @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
  @ApiPropertyOptional({default:0}) @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}
export class CreateFoodSafetyHazardDto {
  @ApiProperty({format:'uuid'}) @IsUUID() productId!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(80) @Matches(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/) code!:string;
  @ApiProperty({minimum:0,maximum:49}) @Type(()=>Number) @IsInt() @Min(0) @Max(49) processStepIndex!:number;
  @ApiProperty({enum:hazardTypes}) @IsIn(hazardTypes) hazardType!:(typeof hazardTypes)[number];
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) hazardDescription!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) sourceOrCause!:string;
  @ApiProperty({minimum:1,maximum:5}) @Type(()=>Number) @IsInt() @Min(1) @Max(5) severity!:number;
  @ApiProperty({minimum:1,maximum:5}) @Type(()=>Number) @IsInt() @Min(1) @Max(5) probability!:number;
  @ApiProperty({enum:controlTypes}) @IsIn(controlTypes) controlType!:(typeof controlTypes)[number];
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) controlMeasure!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) decisionRationale!:string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) criticalLimit?:string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) actionCriterion?:string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) monitoringMethod?:string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(500) monitoringFrequency?:string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) correctiveAction?:string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) verificationMethod?:string;
  @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
  @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() supersedesId?:string;
}
export class FoodSafetyHazardDecisionDto {
  @ApiProperty({enum:['validated','returned']}) @IsIn(['validated','returned']) decision!:'validated'|'returned';
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) note!:string;
}
export class CreateFoodSafetyMonitoringDto {
  @ApiProperty({minimum:-1000000000,maximum:1000000000}) @Type(()=>Number) @IsNumber({maxDecimalPlaces:4}) @Min(-1000000000) @Max(1000000000) measuredValue!:number;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(40) unit!:string;
  @ApiProperty({format:'date-time'}) @IsDateString() observedAt!:string;
  @ApiPropertyOptional({maxLength:2000}) @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) deviationNote?:string;
  @ApiPropertyOptional({maxLength:2000}) @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) correction?:string;
}
