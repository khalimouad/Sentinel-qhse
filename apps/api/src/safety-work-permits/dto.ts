import {Transform,Type} from 'class-transformer';
import {IsDateString,IsIn,IsInt,IsOptional,IsString,IsUUID,Max,MaxLength,Min,MinLength} from 'class-validator';
import {ApiProperty,ApiPropertyOptional} from '@nestjs/swagger';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
export class SafetyWorkPermitQuery {@ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;@ApiPropertyOptional({maxLength:200}) @IsOptional() @Transform(trim) @IsString() @MaxLength(200) search?:string;@ApiPropertyOptional({default:25,minimum:1,maximum:100}) @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;@ApiPropertyOptional({default:0,minimum:0}) @IsOptional() @Type(()=>Number) @IsInt() @Min(0) offset=0}
export class CreateSafetyWorkPermitDto {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiProperty({maxLength:100}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(100) permitNumber!:string;
 @ApiProperty({enum:['hot_work','confined_space','electrical','work_at_height','excavation','other']}) @IsIn(['hot_work','confined_space','electrical','work_at_height','excavation','other']) workType!:string;
 @ApiProperty({maxLength:3000}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(3000) workDescription!:string;
 @ApiProperty({maxLength:500}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(500) location!:string;
 @ApiProperty({maxLength:300}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) contractor!:string;
 @ApiProperty({format:'uuid'}) @IsUUID() supervisorId!:string;
 @ApiProperty({maxLength:2000}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) workerNames!:string;
 @ApiProperty({maxLength:3000}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(3000) hazards!:string;
 @ApiProperty({maxLength:3000}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(3000) controls!:string;
 @ApiProperty({maxLength:2000}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) emergencyPlan!:string;
 @ApiProperty({format:'date-time'}) @IsDateString() validFrom!:string;
 @ApiProperty({format:'date-time'}) @IsDateString() validUntil!:string;
}
export class SafetyWorkPermitDecisionDto {@ApiProperty({enum:['authorized','closed','void']}) @IsIn(['authorized','closed','void']) status!: 'authorized'|'closed'|'void';@ApiProperty({maxLength:2000}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) reason!:string}
