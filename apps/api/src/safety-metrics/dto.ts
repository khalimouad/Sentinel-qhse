import {Transform,Type} from 'class-transformer';
import {IsDateString,IsInt,IsOptional,IsString,IsUUID,Matches,Max,MaxLength,Min,MinLength} from 'class-validator';
import {ApiProperty,ApiPropertyOptional} from '@nestjs/swagger';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
export class SafetyMetricsQuery {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiProperty({format:'date'}) @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) from!:string;
 @ApiProperty({format:'date'}) @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) to!:string;
}
export class SafetyHoursQuery {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiPropertyOptional({format:'date'}) @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) from?:string;
 @ApiPropertyOptional({format:'date'}) @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) to?:string;
 @ApiPropertyOptional({default:25,minimum:1,maximum:100}) @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
 @ApiPropertyOptional({default:0,minimum:0}) @IsOptional() @Type(()=>Number) @IsInt() @Min(0) offset=0;
}
export class CreateSafetyHoursDto {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiProperty({format:'date',description:'Premier jour du mois concerné'}) @Matches(/^\d{4}-\d{2}-01$/) @IsDateString({strict:true}) monthOn!:string;
 @ApiProperty({example:'14520.50'}) @Transform(trim) @IsString() @Matches(/^\d{1,11}(?:\.\d{1,2})?$/) hoursWorked!:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) methodReference!:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) evidenceReference!:string;
 @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() supersedesId?:string;
}
