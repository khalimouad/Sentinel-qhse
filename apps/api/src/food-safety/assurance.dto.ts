import {Transform,Type} from 'class-transformer';
import {IsDateString,IsIn,IsInt,IsNumber,IsOptional,IsString,IsUUID,Max,MaxLength,Min,MinLength} from 'class-validator';
import {ApiProperty,ApiPropertyOptional} from '@nestjs/swagger';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
const checkTypes=['validation','verification'] as const,checkResults=['effective','ineffective','inconclusive'] as const;
const verdicts=['conform','nonconform','inconclusive'] as const;
const prerequisiteTypes=['cleaning','pest_control','personnel_hygiene','allergen_management','food_defense','food_fraud','other'] as const;
export class FoodSafetyAssuranceQuery {@ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;@ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) search='';@ApiPropertyOptional({default:25}) @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;@ApiPropertyOptional({default:0}) @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;}
export class FoodSafetyLabResultQuery {@ApiPropertyOptional({default:25}) @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;@ApiPropertyOptional({default:0}) @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;}
export class FoodSafetyRetirementDto {@ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(1000) reason!:string;}
export class CreateFoodSafetyControlCheckDto {
 @ApiProperty({format:'uuid'}) @IsUUID() hazardId!:string;@ApiProperty({enum:checkTypes}) @IsIn(checkTypes) checkType!:(typeof checkTypes)[number];
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) method!:string;
 @ApiProperty({enum:checkResults}) @IsIn(checkResults) result!:(typeof checkResults)[number];
 @ApiProperty({format:'date-time'}) @IsDateString() checkedOn!:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) note!:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) evidenceReference?:string;
}
export class CreateFoodSafetyLabPlanDto {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;@ApiProperty({format:'uuid'}) @IsUUID() productId!:string;
 @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() hazardId?:string;@ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() lotId?:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) testName!:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(1000) method!:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(300) analyte?:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) frequency!:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(40) unit?:string;
 @ApiPropertyOptional() @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:4}) @Min(-1000000000) @Max(1000000000) minimumValue?:number;
 @ApiPropertyOptional() @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:4}) @Min(-1000000000) @Max(1000000000) maximumValue?:number;
 @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
}
export class CreateFoodSafetyLabResultDto {
 @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() lotId?:string;@ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(120) sampleReference!:string;
 @ApiPropertyOptional({format:'date'}) @IsOptional() @IsDateString() nextDueOn?:string;
 @ApiProperty({format:'date-time'}) @IsDateString() sampledAt!:string;@ApiProperty({format:'date-time'}) @IsDateString() testedAt!:string;
 @ApiPropertyOptional() @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:4}) @Min(-1000000000) @Max(1000000000) resultValue?:number;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) resultText?:string;
 @ApiProperty({enum:verdicts}) @IsIn(verdicts) verdict!:(typeof verdicts)[number];
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) deviationNote?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) correctiveAction?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) evidenceReference?:string;
}
export class CreateFoodSafetyPrerequisiteProgramDto {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;@ApiProperty({enum:prerequisiteTypes}) @IsIn(prerequisiteTypes) programType!:(typeof prerequisiteTypes)[number];
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) title!:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(5000) procedure!:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) frequency!:string;
 @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
}
export class CreateFoodSafetyPrerequisiteRecordDto {
 @ApiProperty({format:'uuid'}) @IsUUID() programId!:string;@ApiProperty({format:'date-time'}) @IsDateString() performedAt!:string;@ApiPropertyOptional({format:'date'}) @IsOptional() @IsDateString() nextDueOn?:string;
 @ApiProperty({enum:verdicts}) @IsIn(verdicts) outcome!:(typeof verdicts)[number];
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(3000) note!:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) correctiveAction?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) evidenceReference?:string;
}
