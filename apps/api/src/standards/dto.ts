import { Type,Transform } from 'class-transformer';
import { ArrayMaxSize,ArrayMinSize,IsArray,IsDateString,IsIn,IsInt,IsOptional,IsString,IsUUID,Max,MaxLength,Min,MinLength,ValidateNested } from 'class-validator';
import { ApiProperty,ApiPropertyOptional } from '@nestjs/swagger';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
export class HlsClauseDto {
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(120) clauseRef!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(500) title!:string;
  @ApiProperty({enum:['not_assessed','compliant','partial','noncompliant','not_applicable']}) @IsIn(['not_assessed','compliant','partial','noncompliant','not_applicable']) assessmentStatus!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) justification!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) evidenceReference!:string;
  @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
}
export class CreateHlsDiagnosticDto {
  @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) standardTitle!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(200) standardEdition!:string;
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) scope!:string;
  @ApiProperty({format:'date'}) @IsDateString({strict:true}) reviewOn!:string;
  @ApiProperty({type:[HlsClauseDto]}) @IsArray() @ArrayMinSize(1) @ArrayMaxSize(500) @ValidateNested({each:true}) @Type(()=>HlsClauseDto) clauses!:HlsClauseDto[];
}
export class ReviseHlsDiagnosticDto extends CreateHlsDiagnosticDto {
  @ApiProperty() @IsInt() @Min(1) expectedRevision!:number;
}
export class HlsDiagnosticQuery {
  @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() siteId?:string;
  @ApiPropertyOptional({default:25,maximum:100}) @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
  @ApiPropertyOptional({default:0}) @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}
export class HlsDiagnosticActionDto {
  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(500) title!:string;
  @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
  @ApiProperty({enum:['normal','high']}) @IsIn(['normal','high']) priority!:'normal'|'high';
  @ApiPropertyOptional({format:'date'}) @IsOptional() @IsDateString({strict:true}) dueDate?:string;
}

export class IgnoreHlsSuggestionDto {
 @ApiProperty({maxLength:2000}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) reason!:string;
}
