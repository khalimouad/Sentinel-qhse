import {Transform,Type} from 'class-transformer';
import {IsDateString,IsInt,IsOptional,IsString,IsUUID,Max,MaxLength,Min,MinLength} from 'class-validator';
import {ApiProperty,ApiPropertyOptional} from '@nestjs/swagger';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
export class CreateSafetyVisitDto {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiProperty({maxLength:100}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(100) visitNumber!:string;
 @ApiPropertyOptional({maxLength:300}) @IsOptional() @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) companyName?:string;
 @ApiPropertyOptional({format:'uuid',description:'Fiche d’entreprise extérieure évaluée du même site'}) @IsOptional() @IsUUID() contractorId?:string;
 @ApiProperty({maxLength:200}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(200) visitorName!:string;
 @ApiProperty({format:'uuid'}) @IsUUID() hostId!:string;
 @ApiProperty({maxLength:2000}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) purpose!:string;
 @ApiProperty({maxLength:2000}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) emergencyInstructions!:string;
 @ApiProperty({format:'date-time'}) @IsDateString() plannedFrom!:string;
 @ApiProperty({format:'date-time'}) @IsDateString() plannedUntil!:string;
}
export class SafetyVisitQueryDto {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiPropertyOptional({maxLength:200}) @IsOptional() @Transform(trim) @IsString() @MaxLength(200) search?:string;
 @ApiPropertyOptional({default:25,minimum:1,maximum:100}) @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
 @ApiPropertyOptional({default:0,minimum:0}) @IsOptional() @Type(()=>Number) @IsInt() @Min(0) offset=0;
}
export class SafetyVisitEventDto {@ApiProperty({maxLength:1000}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(1000) reason!:string}
