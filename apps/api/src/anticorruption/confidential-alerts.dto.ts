import { Transform,Type } from 'class-transformer';
import { IsIn,IsInt,IsOptional,IsString,IsUUID,Max,MaxLength,Min,MinLength,Matches } from 'class-validator';
const trim=({value}:{value:unknown})=>typeof value==='string'?value.trim():value;
export class CreateConfidentialAlertDto {
 @IsUUID() siteId!:string;
 @IsUUID() investigatorId!:string;
 @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) title!:string;
 @IsIn(['bribery','conflict_of_interest','fraud','retaliation','other']) category!:'bribery'|'conflict_of_interest'|'fraud'|'retaliation'|'other';
 @Transform(trim) @IsString() @MinLength(1) @MaxLength(12000) description!:string;
}
export class UpdateConfidentialAlertDto {
 @IsInt() @Min(1) revision!:number;
 @IsIn(['received','triage','investigation','closed']) status!:'received'|'triage'|'investigation'|'closed';
 @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) note!:string;
 @IsOptional() @Transform(trim) @IsString() @MinLength(1) @MaxLength(12000) closureConclusion?:string;
}
export class CreateConfidentialAlertNoteDto {
 @Transform(trim) @IsString() @MinLength(1) @MaxLength(12000) note!:string;
 @IsIn(['reporter','investigators']) visibility!:'reporter'|'investigators';
}
export class AssignConfidentialAlertInvestigatorDto { @IsUUID() investigatorId!:string; }
export class RevokeConfidentialAlertReporterDto { @IsInt() @Min(1) revision!:number; @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) reason!:string; }
export class CreateConfidentialIntakeLinkDto {
 @IsUUID() siteId!:string;
 @IsUUID() investigatorId!:string;
 @Type(()=>Number) @IsInt() @Min(1) @Max(90) expiresInDays=30;
}
export class RevokeConfidentialIntakeLinkDto { @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) reason!:string; }
export class SubmitAnonymousConfidentialAlertDto {
 @IsString() @Matches(/^[A-Za-z0-9_-]{43}$/) token!:string;
 @IsOptional() @IsString() @MaxLength(0) website?:string;
 @Transform(trim) @IsString() @MinLength(1) @MaxLength(300) title!:string;
 @IsIn(['bribery','conflict_of_interest','fraud','retaliation','other']) category!:'bribery'|'conflict_of_interest'|'fraud'|'retaliation'|'other';
 @Transform(trim) @IsString() @MinLength(1) @MaxLength(12000) description!:string;
}
export class AnonymousConfidentialFollowupDto { @IsString() @Matches(/^[A-Za-z0-9_-]{32}$/) code!:string; }
export class AnonymousConfidentialReplyDto extends AnonymousConfidentialFollowupDto { @Transform(trim) @IsString() @MinLength(1) @MaxLength(4000) note!:string; }
export class ConfidentialAlertQuery { @Type(()=>Number) @IsInt() @Min(1) @Max(100) limit=25; @Type(()=>Number) @IsInt() @Min(0) @Max(100000) offset=0; }
