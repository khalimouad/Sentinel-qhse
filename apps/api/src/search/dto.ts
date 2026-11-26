import { IsOptional,IsString,IsUUID,MaxLength,MinLength } from 'class-validator';
import { ApiProperty,ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class GlobalSearchQuery {
  @ApiProperty({minLength:2,maxLength:100})
  @Transform(({value}:{value:unknown})=>typeof value==='string'?value.trim():value)
  @IsString() @MinLength(2) @MaxLength(100) q!:string;
  @ApiPropertyOptional({format:'uuid'}) @IsOptional() @IsUUID() siteId?:string;
}
