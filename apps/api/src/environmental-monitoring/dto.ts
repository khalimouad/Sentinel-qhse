import {Transform,Type} from 'class-transformer';
import {IsDateString,IsIn,IsInt,IsNumber,IsOptional,IsString,IsUUID,Max,MaxLength,Min,MinLength,Matches} from 'class-validator';
import {ApiProperty,ApiPropertyOptional} from '@nestjs/swagger';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
export class EnvironmentalMonitoringQuery {
 @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() siteId?:string;
 @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) search?:string;
 @ApiPropertyOptional({enum:['consumption','emission','waste','emergency']}) @IsOptional() @IsIn(['consumption','emission','waste','emergency']) kind?:string;
 @ApiPropertyOptional({default:25}) @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
 @ApiPropertyOptional({default:0}) @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}
export class CreateEnvironmentalMonitoringDto {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiProperty({enum:['consumption','emission','waste','emergency']}) @IsIn(['consumption','emission','waste','emergency']) recordKind!:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) title!:string;
 @ApiProperty({format:'date'}) @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) periodStart!:string;
 @ApiProperty({format:'date'}) @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) periodEnd!:string;
 @ApiPropertyOptional() @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:6}) @Min(0) quantity?:number;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MinLength(1) @MaxLength(40) unit?:string;
 @ApiPropertyOptional() @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:9}) @Min(0) emissionFactor?:number;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) emissionFactorSource?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MinLength(1) @MaxLength(200) manifestReference?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(4000) description='';
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(4000) response='';
 @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() relatedAspectId?:string;
 @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) evidenceReference!:string;
}
