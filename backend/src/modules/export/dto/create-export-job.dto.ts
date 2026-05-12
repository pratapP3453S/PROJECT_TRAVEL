import { IsEnum, IsObject, IsOptional } from 'class-validator';
import { DocumentFormat, DocumentType } from '@prisma/client';

export class CreateExportJobDto {
  @IsEnum(DocumentType)
  type: DocumentType;

  @IsEnum(DocumentFormat)
  format: DocumentFormat;

  @IsOptional()
  @IsObject()
  filters?: Record<string, unknown>;
}
