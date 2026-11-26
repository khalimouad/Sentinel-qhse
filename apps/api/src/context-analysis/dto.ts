import {Transform,Type} from 'class-transformer';
import {ArrayMaxSize,ArrayMinSize,ArrayUnique,IsArray,IsDateString,IsIn,IsInt,IsOptional,IsString,IsUUID,Max,MaxLength,Min,MinLength} from 'class-validator';
import {ApiProperty,ApiPropertyOptional} from '@nestjs/swagger';
export const partyTypes=['customer','employee','supplier','authority','community','owner','partner','other'] as const;
export class InterestedPartyDto {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiProperty({maxLength:300}) @Transform(({value})=>typeof value==='string'?value.trim():value) @IsString() @MinLength(1) @MaxLength(300) partyName!:string;
 @ApiProperty({enum:partyTypes}) @IsIn(partyTypes) partyType!:string;
 @ApiProperty({maxLength:4000}) @Transform(({value})=>typeof value==='string'?value.trim():value) @IsString() @MinLength(1) @MaxLength(4000) needs!:string;
 @ApiProperty({maxLength:4000}) @Transform(({value})=>typeof value==='string'?value.trim():value) @IsString() @MinLength(1) @MaxLength(4000) expectations!:string;
 @ApiPropertyOptional({maxLength:2000}) @IsOptional() @Transform(({value})=>typeof value==='string'?value.trim():value) @IsString() @MaxLength(2000) monitoring?:string;
 @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
 @ApiProperty({format:'date'}) @IsDateString({strict:true}) reviewOn!:string;
}
export class InterestedPartyRevisionDto extends InterestedPartyDto {
 @ApiProperty({minimum:1}) @Type(()=>Number) @IsInt() @Min(1) expectedRevision!:number;
}
export class InterestedPartyQuery {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiPropertyOptional({maxLength:200}) @IsOptional() @IsString() @MaxLength(200) search?:string;
 @ApiPropertyOptional({enum:partyTypes}) @IsOptional() @IsIn(partyTypes) type?:string;
 @ApiPropertyOptional({default:25}) @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
 @ApiPropertyOptional({default:0}) @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}
export const contextCategories=['strength','weakness','opportunity','threat','political','economic','social','technological','environmental','legal'] as const;
export class ContextFactorDto {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiProperty({enum:['swot','pestel']}) @IsIn(['swot','pestel']) framework!:string;
 @ApiProperty({enum:contextCategories}) @IsIn(contextCategories) category!:string;
 @ApiProperty({maxLength:4000}) @Transform(({value})=>typeof value==='string'?value.trim():value) @IsString() @MinLength(1) @MaxLength(4000) description!:string;
 @ApiProperty({maxLength:3000}) @Transform(({value})=>typeof value==='string'?value.trim():value) @IsString() @MinLength(1) @MaxLength(3000) impact!:string;
 @ApiPropertyOptional({maxLength:3000}) @IsOptional() @Transform(({value})=>typeof value==='string'?value.trim():value) @IsString() @MaxLength(3000) response?:string;
 @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
 @ApiProperty({format:'date'}) @IsDateString({strict:true}) reviewOn!:string;
}
export class ContextFactorRevisionDto extends ContextFactorDto {
 @ApiProperty({minimum:1}) @Type(()=>Number) @IsInt() @Min(1) expectedRevision!:number;
}
export class ContextFactorQuery extends InterestedPartyQuery {
 @ApiPropertyOptional({enum:['swot','pestel']}) @IsOptional() @IsIn(['swot','pestel']) framework?:string;
}
export class ContextReviewDto {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiProperty({format:'date'}) @IsDateString({strict:true}) meetingOn!:string;
 @ApiProperty({format:'date'}) @IsDateString({strict:true}) periodStart!:string;
 @ApiProperty({format:'date'}) @IsDateString({strict:true}) periodEnd!:string;
 @ApiProperty({type:[String],minItems:1,maxItems:30}) @IsArray() @ArrayMinSize(1) @ArrayMaxSize(30) @ArrayUnique() @IsUUID(undefined,{each:true}) participantIds!:string[];
 @ApiProperty({maxLength:4000}) @Transform(({value})=>typeof value==='string'?value.trim():value) @IsString() @MinLength(1) @MaxLength(4000) agenda!:string;
 @ApiProperty({maxLength:6000}) @Transform(({value})=>typeof value==='string'?value.trim():value) @IsString() @MinLength(1) @MaxLength(6000) summary!:string;
 @ApiProperty({maxLength:6000}) @Transform(({value})=>typeof value==='string'?value.trim():value) @IsString() @MinLength(1) @MaxLength(6000) decisions!:string;
}
export class ContextReviewRevisionDto extends ContextReviewDto {
 @ApiProperty({minimum:1}) @Type(()=>Number) @IsInt() @Min(1) expectedRevision!:number;
}
export class ContextReviewQuery {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiPropertyOptional({default:25}) @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
 @ApiPropertyOptional({default:0}) @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}
export class ContextReviewActionDto {
 @ApiProperty({maxLength:500}) @Transform(({value})=>typeof value==='string'?value.trim():value) @IsString() @MinLength(1) @MaxLength(500) title!:string;
 @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
 @ApiProperty({enum:['normal','high']}) @IsIn(['normal','high']) priority!:'normal'|'high';
 @ApiPropertyOptional({format:'date'}) @IsOptional() @IsDateString({strict:true}) dueDate?:string;
}
