import {Transform,Type} from 'class-transformer';
import {IsDateString,IsIn,IsInt,IsNumber,IsOptional,IsString,IsUUID,Matches,Max,MaxLength,Min,MinLength} from 'class-validator';
import {ApiProperty,ApiPropertyOptional} from '@nestjs/swagger';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
const linkTypes=['input','output','transformation','shipment','customer_return'] as const;
const eventTypes=['blocked','customer_notified','authority_notified','recovered','disposed','note','closed'] as const;
const lotStatuses=['blocked','released','recalled','disposed'] as const;
export class FoodSafetyLotQuery { @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string; @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) search?:string; @ApiPropertyOptional({default:25}) @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25; @ApiPropertyOptional({default:0}) @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0; }
export class FoodSafetyRecallQuery { @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string; @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(200) search=''; @ApiPropertyOptional({default:25}) @IsOptional() @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25; @ApiPropertyOptional({default:0}) @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0; }
export class CreateFoodSafetyLotDto {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiProperty({format:'uuid'}) @IsUUID() productId!:string;
 @ApiPropertyOptional({format:'uuid',description:'Lot précédent à réviser'}) @IsOptional() @IsUUID() supersedesId?:string;
 @ApiPropertyOptional({maxLength:2000}) @IsOptional() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) changeReason?:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(120) lotCode!:string;
 @ApiPropertyOptional({format:'date',description:'Date calendaire YYYY-MM-DD; normalisée à minuit UTC'}) @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) manufacturedAt?:string;
 @ApiPropertyOptional({format:'date',description:'Date calendaire YYYY-MM-DD; normalisée à minuit UTC'}) @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) expiresAt?:string;
 @ApiPropertyOptional({minimum:0}) @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:4}) @Min(0) @Max(1000000000) quantity?:number;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(40) unit?:string;
}
export class CreateFoodSafetyLotStatusDto {
 @ApiProperty({enum:lotStatuses}) @IsIn(lotStatuses) status!:(typeof lotStatuses)[number];
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) reason!:string;
 @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() recallId?:string;
}
export class CreateFoodSafetyLotLinkDto {
 @ApiProperty({format:'uuid'}) @IsUUID() sourceLotId!:string; @ApiProperty({format:'uuid'}) @IsUUID() targetLotId!:string;
 @ApiProperty({enum:linkTypes}) @IsIn(linkTypes) linkType!:(typeof linkTypes)[number];
 @ApiPropertyOptional({minimum:0}) @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:4}) @Min(0) @Max(1000000000) quantity?:number;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(40) unit?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(300) counterparty?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(300) reference?:string;
 @ApiProperty() @IsDateString() occurredAt!:string;
}
export class CreateFoodSafetyRecallDto {
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiProperty({format:'uuid'}) @IsUUID() rootLotId!:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(100) reference!:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) reason!:string;
 @ApiProperty({enum:['exercise','active']}) @IsIn(['exercise','active']) status!:'exercise'|'active';
 @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
}
export class CreateFoodSafetyRecallEventDto {
 @ApiProperty({format:'uuid'}) @IsUUID() lotId!:string;
 @ApiProperty({enum:eventTypes}) @IsIn(eventTypes) eventType!:(typeof eventTypes)[number];
 @ApiPropertyOptional({minimum:0}) @IsOptional() @Type(()=>Number) @IsNumber({maxDecimalPlaces:4}) @Min(0) @Max(1000000000) quantity?:number;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(300) counterparty?:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) note!:string;
}
