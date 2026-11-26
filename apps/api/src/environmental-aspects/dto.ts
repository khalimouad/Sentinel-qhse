import {Transform,Type} from 'class-transformer';
import {IsBoolean,IsDateString,IsIn,IsInt,IsOptional,IsString,IsUUID,Matches,Max,MaxLength,Min,MinLength} from 'class-validator';
import {ApiProperty,ApiPropertyOptional} from '@nestjs/swagger';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
export class EnvironmentalAspectQuery {
  @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() siteId?:string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) search?:string;
  @ApiPropertyOptional({default:25}) @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
  @ApiPropertyOptional({default:0}) @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}
export class CreateEnvironmentalAspectDto {
  @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(80) @Matches(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/) code!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) activity!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) aspect!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) impact!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(200) lifecycleStage!:string;
  @ApiProperty({enum:['normal','abnormal','emergency']}) @IsIn(['normal','abnormal','emergency']) condition!:'normal'|'abnormal'|'emergency';
  @ApiProperty({minimum:1,maximum:5}) @Type(()=>Number) @IsInt() @Min(1) @Max(5) severity!:number;
  @ApiProperty({minimum:1,maximum:5}) @Type(()=>Number) @IsInt() @Min(1) @Max(5) frequency!:number;
  @ApiProperty({minimum:1,maximum:25}) @Type(()=>Number) @IsInt() @Min(1) @Max(25) significanceThreshold!:number;
  @ApiProperty() @IsBoolean() legalDuty!:boolean;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) controls!:string;
  @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
  @ApiProperty({format:'date'}) @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) reviewOn!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) evidenceReference!:string;
  @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() supersedesId?:string;
}
