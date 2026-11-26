import {Transform,Type} from 'class-transformer';
import {IsDateString,IsIn,IsInt,IsOptional,IsString,IsUUID,Max,MaxLength,Min,MinLength} from 'class-validator';
import {ApiProperty,ApiPropertyOptional} from '@nestjs/swagger';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
export class CompetencyRecordDto {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiProperty({format:'uuid'}) @IsUUID() memberId!:string;
 @ApiPropertyOptional({format:'uuid',description:'Formation dont l’efficacité est évaluée'}) @IsOptional() @IsUUID() trainingRecordId?:string;
 @ApiPropertyOptional({enum:['effective','partial','ineffective']}) @IsOptional() @IsIn(['effective','partial','ineffective']) trainingEffectiveness?:'effective'|'partial'|'ineffective';
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(200) competency!:string;
 @ApiProperty({enum:['assessment','training','authorization']}) @IsIn(['assessment','training','authorization']) recordType!:'assessment'|'training'|'authorization';
 @ApiPropertyOptional({minimum:0,maximum:5}) @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(5) level?:number;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) outcome!:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MinLength(1) @MaxLength(200) provider?:string;
 @ApiProperty({format:'date'}) @IsDateString({strict:true}) completedOn!:string;
 @ApiPropertyOptional({format:'date'}) @IsOptional() @IsDateString({strict:true}) validUntil?:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) evidenceReference!:string;
}
export class CompetencyQuery {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() memberId?:string;
 @ApiPropertyOptional({enum:['assessment','training','authorization']}) @IsOptional() @IsIn(['assessment','training','authorization']) recordType?:'assessment'|'training'|'authorization';
 @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) search?:string;
 @ApiPropertyOptional({default:25}) @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
 @ApiPropertyOptional({default:0}) @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}
