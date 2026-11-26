import {Transform,Type} from 'class-transformer';
import {IsDateString,IsIn,IsInt,IsOptional,IsString,IsUUID,Max,MaxLength,Min,MinLength} from 'class-validator';
import {ApiProperty,ApiPropertyOptional} from '@nestjs/swagger';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
export class EquipmentQuery {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) search?:string;
 @ApiPropertyOptional({default:25}) @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
 @ApiPropertyOptional({default:0}) @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}
export class CreateEquipmentDto {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiProperty({maxLength:300}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) name!:string;
 @ApiProperty({maxLength:120}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(120) assetTag!:string;
 @ApiPropertyOptional({maxLength:200}) @IsOptional() @Transform(trim) @IsString() @MaxLength(200) serialNumber?:string;
 @ApiPropertyOptional({maxLength:200}) @IsOptional() @Transform(trim) @IsString() @MaxLength(200) manufacturer?:string;
 @ApiPropertyOptional({maxLength:200}) @IsOptional() @Transform(trim) @IsString() @MaxLength(200) model?:string;
 @ApiPropertyOptional({maxLength:300}) @IsOptional() @Transform(trim) @IsString() @MaxLength(300) location?:string;
 @ApiProperty({enum:['low','medium','high']}) @IsIn(['low','medium','high']) criticality!:'low'|'medium'|'high';
 @ApiPropertyOptional({minimum:1,maximum:60}) @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(60) calibrationIntervalMonths?:number;
 @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
}
export class CreateEquipmentEventDto {
 @ApiProperty({enum:['inspection','maintenance','repair','calibration']}) @IsIn(['inspection','maintenance','repair','calibration']) eventType!:'inspection'|'maintenance'|'repair'|'calibration';
 @ApiProperty({format:'date'}) @IsDateString({strict:true}) performedOn!:string;
 @ApiPropertyOptional({format:'date'}) @IsOptional() @IsDateString({strict:true}) nextDueOn?:string;
 @ApiProperty({enum:['conform','nonconform','not_applicable']}) @IsIn(['conform','nonconform','not_applicable']) result!:'conform'|'nonconform'|'not_applicable';
 @ApiPropertyOptional({maxLength:200}) @IsOptional() @Transform(trim) @IsString() @MaxLength(200) provider?:string;
 @ApiProperty({maxLength:2000}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) evidenceReference!:string;
 @ApiProperty({maxLength:4000}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) conclusion!:string;
}
