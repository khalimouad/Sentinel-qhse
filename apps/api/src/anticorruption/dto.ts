import {Transform,Type} from 'class-transformer';
import {IsDateString,IsIn,IsInt,IsOptional,IsString,IsUUID,Matches,Max,MaxLength,Min,MinLength,ValidateNested,IsEmail,ValidateIf} from 'class-validator';
import {ApiProperty,ApiPropertyOptional} from '@nestjs/swagger';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
export class EthicsQuery {
 @ApiProperty({enum:['third_party','assessment','gift','conflict','donation','control']}) @IsIn(['third_party','assessment','gift','conflict','donation','control']) kind!:string;
 @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() siteId?:string;
 @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) search?:string;
 @ApiPropertyOptional({enum:['unspecified','supplier','customer','partner','intermediary','other']}) @IsOptional() @IsIn(['unspecified','supplier','customer','partner','intermediary','other']) partyType?:string;
 @ApiPropertyOptional({default:25}) @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
 @ApiPropertyOptional({default:0}) @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}
export class EthicsExportQuery {
 @ApiProperty({enum:['third_party','assessment','gift','conflict','donation','control']}) @IsIn(['third_party','assessment','gift','conflict','donation','control']) kind!:string;
 @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() siteId?:string;
 @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) search?:string;
}
export class CreateEthicsDto {
 @ApiPropertyOptional({enum:['unspecified','supplier','customer','partner','intermediary','other']}) @IsOptional() @IsIn(['unspecified','supplier','customer','partner','intermediary','other']) partyType?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(200) registrationNumber?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(200) contactName?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(254) @ValidateIf((_object,value)=>value!=='') @IsEmail() contactEmail?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) businessActivity?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(4000) ownershipNotes?:string;

 @ApiProperty({enum:['third_party','assessment','gift','conflict','donation','control']}) @IsIn(['third_party','assessment','gift','conflict','donation','control']) kind!:string;
 @ApiProperty({format:'uuid'}) @IsUUID() siteId!:string;
 @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) title!:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(6000) description?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(80) country?:string;
 @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() partyId?:string;
 @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() riskId?:string;
 @ApiPropertyOptional({enum:['unassessed','low','medium','high']}) @IsOptional() @IsIn(['unassessed','low','medium','high']) risk?:string;
 @ApiPropertyOptional() @IsOptional() @Matches(/^\d{1,12}(?:\.\d{1,2})?$/) amount?:string;
 @ApiPropertyOptional({enum:['EUR','XOF','XAF','MAD','USD','GBP']}) @IsOptional() @IsIn(['EUR','XOF','XAF','MAD','USD','GBP']) currency?:string;
 @ApiPropertyOptional({format:'date'}) @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) occurredOn?:string;
 @ApiPropertyOptional({format:'date'}) @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) reviewOn?:string;
 @ApiPropertyOptional({minimum:0,maximum:60,description:'0 désactive la planification récurrente'}) @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(60) testFrequencyMonths?:number;
}
export class EthicsQuestionnaireDto {
 @ApiPropertyOptional({enum:['yes','no','unknown']}) @IsOptional() @IsIn(['yes','no','unknown']) ownership_known?:string;
 @ApiPropertyOptional({enum:['yes','no','unknown']}) @IsOptional() @IsIn(['yes','no','unknown']) public_official_link?:string;
 @ApiPropertyOptional({enum:['yes','no','unknown']}) @IsOptional() @IsIn(['yes','no','unknown']) anticorruption_policy?:string;
 @ApiPropertyOptional({enum:['yes','no','unknown']}) @IsOptional() @IsIn(['yes','no','unknown']) adverse_history?:string;
 @ApiPropertyOptional({enum:['yes','no','unknown']}) @IsOptional() @IsIn(['yes','no','unknown']) intermediary_use?:string;
}
export class UpdateEthicsDto {
 @ApiPropertyOptional({enum:['unspecified','supplier','customer','partner','intermediary','other']}) @IsOptional() @IsIn(['unspecified','supplier','customer','partner','intermediary','other']) partyType?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(200) registrationNumber?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(200) contactName?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(254) @ValidateIf((_object,value)=>value!=='') @IsEmail() contactEmail?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(2000) businessActivity?:string;
 @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(4000) ownershipNotes?:string;

 @ApiPropertyOptional() @IsOptional() @Matches(/^\d{1,12}(?:\.\d{1,2})?$/) amount?:string;
 @ApiPropertyOptional({enum:['EUR','XOF','XAF','MAD','USD','GBP']}) @IsOptional() @IsIn(['EUR','XOF','XAF','MAD','USD','GBP']) currency?:string;
 @ApiPropertyOptional({type:EthicsQuestionnaireDto}) @IsOptional() @ValidateNested() @Type(()=>EthicsQuestionnaireDto) questionnaire?:EthicsQuestionnaireDto;
 @ApiProperty() @IsInt() @Min(1) revision!:number;
 @ApiProperty({enum:['open','reviewed','closed']}) @IsIn(['open','reviewed','closed']) status!:string;
 @ApiProperty({enum:['unassessed','low','medium','high']}) @IsIn(['unassessed','low','medium','high']) risk!:string;
 @ApiProperty() @Transform(trim) @IsString() @MaxLength(6000) description!:string;
 @ApiPropertyOptional({format:'date'}) @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) reviewOn?:string;
 @ApiPropertyOptional({minimum:0,maximum:60,description:'0 désactive la planification récurrente'}) @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(60) testFrequencyMonths?:number;
}

export class EthicsDecisionDto {
 @ApiProperty() @IsInt() @Min(1) revision!:number;
 @ApiProperty({enum:['approve','reject','conditional']}) @IsIn(['approve','reject','conditional']) decision!:string;
 @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) note!:string;
}
export class CreateEthicsDueDiligenceDto {
 @ApiProperty({enum:['ownership_verified','sanctions_screened','pep_screened','adverse_media_reviewed','public_officials_checked','intermediary_reviewed','policy_reviewed']}) @IsIn(['ownership_verified','sanctions_screened','pep_screened','adverse_media_reviewed','public_officials_checked','intermediary_reviewed','policy_reviewed']) checkCode!:string;
 @ApiProperty({enum:['no_concern','concern','not_verified']}) @IsIn(['no_concern','concern','not_verified']) outcome!:string;
 @ApiProperty({maxLength:2000,description:'Reference supplied by the organization; no source is inferred or fetched.'}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) sourceReference!:string;
 @ApiPropertyOptional({maxLength:3000}) @IsOptional() @Transform(trim) @IsString() @MaxLength(3000) note?:string;
 @ApiPropertyOptional({maxLength:300}) @IsOptional() @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) screeningSubject?:string;
 @ApiPropertyOptional({maxLength:300}) @IsOptional() @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) sourceName?:string;
 @ApiPropertyOptional({maxLength:200}) @IsOptional() @Transform(trim) @IsString() @MaxLength(200) sourceVersion?:string;
 @ApiPropertyOptional({format:'date'}) @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) sourceCheckedOn?:string;
 @ApiPropertyOptional({enum:['no_match','possible_match','confirmed_match','inconclusive']}) @IsOptional() @IsIn(['no_match','possible_match','confirmed_match','inconclusive']) matchDisposition?:string;
}
export class ReviewThirdPartyRiskDto {
 @ApiProperty({minimum:1}) @IsInt() @Min(1) revision!:number;
 @ApiProperty({enum:['unassessed','low','medium','high']}) @IsIn(['unassessed','low','medium','high']) risk!:string;
 @ApiProperty({maxLength:4000}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) rationale!:string;
}
export class RiskReviewsQuery {
 @ApiPropertyOptional({default:25}) @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
 @ApiPropertyOptional({default:0}) @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}
export class EthicsHistoryQuery {
 @ApiPropertyOptional({default:25}) @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
 @ApiPropertyOptional({default:0}) @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}

export class EthicsSummaryQuery {
 @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() siteId?:string;
 @ApiPropertyOptional({format:'date'}) @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) from?:string;
 @ApiPropertyOptional({format:'date'}) @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) to?:string;
}

export class PartyRelationsQuery {
 @ApiPropertyOptional({enum:['assessment','gift','conflict','donation']}) @IsOptional() @IsIn(['assessment','gift','conflict','donation']) kind?:string;
 @ApiPropertyOptional({default:25}) @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
 @ApiPropertyOptional({default:0}) @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}

export class SupplierEvaluationDto {
 @ApiProperty({format:'date'}) @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) evaluatedOn!:string;
 @ApiPropertyOptional({format:'uuid',description:'Audit finalisé du même site'}) @IsOptional() @IsUUID() auditId?:string;
 @ApiProperty({minimum:1,maximum:5}) @Type(()=>Number) @IsInt() @Min(1) @Max(5) qualityScore!:number;
 @ApiProperty({minimum:1,maximum:5}) @Type(()=>Number) @IsInt() @Min(1) @Max(5) deliveryScore!:number;
 @ApiProperty({minimum:1,maximum:5}) @Type(()=>Number) @IsInt() @Min(1) @Max(5) serviceScore!:number;
 @ApiProperty({minimum:1,maximum:5}) @Type(()=>Number) @IsInt() @Min(1) @Max(5) complianceScore!:number;
 @ApiProperty({minimum:1,maximum:5}) @Type(()=>Number) @IsInt() @Min(1) @Max(5) sustainabilityScore!:number;
 @ApiPropertyOptional({minimum:0,maximum:100000}) @IsOptional() @Type(()=>Number) @IsInt() @Min(0) @Max(100000) complaintsCount?:number;
 @ApiPropertyOptional({maxLength:1000}) @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) auditReference?:string;
 @ApiProperty({maxLength:2000}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(2000) evidenceReference!:string;
 @ApiProperty({maxLength:4000}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) conclusion!:string;
 @ApiProperty({enum:['approved','conditional','suspended']}) @IsIn(['approved','conditional','suspended']) recommendation!:'approved'|'conditional'|'suspended';
 @ApiProperty({format:'date'}) @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) nextReviewOn!:string;
}
export class SupplierEvaluationsQuery {
 @ApiPropertyOptional({default:25}) @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25;
 @ApiPropertyOptional({default:0}) @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0;
}
export class SupplierEvaluationActionDto {
 @ApiProperty({maxLength:500}) @Transform(trim) @IsString() @MinLength(1) @MaxLength(500) title!:string;
 @ApiProperty({format:'uuid'}) @IsUUID() ownerId!:string;
 @ApiProperty({enum:['normal','high']}) @IsIn(['normal','high']) priority!:'normal'|'high';
 @ApiPropertyOptional({format:'date'}) @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({strict:true}) dueDate?:string;
}
