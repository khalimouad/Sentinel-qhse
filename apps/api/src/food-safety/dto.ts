import {Transform,Type} from 'class-transformer';
import {ArrayMaxSize,ArrayMinSize,IsArray,IsInt,IsOptional,IsString,IsUUID,Matches,Max,MaxLength,Min,MinLength} from 'class-validator';
import {ApiProperty,ApiPropertyOptional} from '@nestjs/swagger';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
export class FoodSafetyProductQuery {
  @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() siteId?:string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) search?:string;
  @ApiPropertyOptional({default:25}) @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
  @ApiPropertyOptional({default:0}) @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}
export class CreateFoodSafetyProductDto {
  @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(80) @Matches(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/) code!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) name!:string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(4000) description?:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) intendedUse!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(1000) targetConsumers!:string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) allergens?:string;
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) packaging?:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(1000) storageConditions!:string;
  @ApiPropertyOptional({minimum:1,maximum:36500}) @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(36500) shelfLifeDays?:number;
  @ApiProperty({type:[String],minItems:1,maxItems:50}) @Transform(({value})=>Array.isArray(value)?value.map(item=>typeof item==='string'?item.trim():item):value) @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @IsString({each:true}) @MinLength(1,{each:true}) @MaxLength(500,{each:true}) processSteps!:string[];
  @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
  @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() supersedesId?:string;
}
