import {Transform,Type} from 'class-transformer';
import {IsDateString,IsInt,IsOptional,IsString,IsUUID,Matches,Max,MaxLength,Min,MinLength} from 'class-validator';
import {ApiProperty,ApiPropertyOptional} from '@nestjs/swagger';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
export class EnvironmentalPermitQuery {
  @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() siteId?:string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) search?:string;
  @ApiPropertyOptional({default:25}) @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
  @ApiPropertyOptional({default:0}) @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}
export class CreateEnvironmentalPermitDto {
  @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(100) permitNumber!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) title!:string;
  @ApiProperty() @Transform(({value}:{value:unknown})=>typeof value==='string'?value.trim().toUpperCase():value) @Matches(/^[A-Z][A-Z0-9_-]{1,19}$/) jurisdiction!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) issuingAuthority!:string;
  @ApiProperty({format:'date'}) @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) issuedOn!:string;
  @ApiProperty({format:'date'}) @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) validUntil!:string;
  @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) evidenceReference!:string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(4000) notes='';
  @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() supersedesId?:string;
}
