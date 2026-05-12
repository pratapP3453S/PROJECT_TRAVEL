import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString, IsUrl } from 'class-validator';
import { AgencyDocumentType } from '@prisma/client';

/**
 * UploadAgencyDocumentDto — body for `POST /agencies/me/documents`.
 *
 * The actual file bytes go through the existing `Upload` module (server-mediated
 * or presigned). This DTO only registers the resulting permanent URL against
 * the agency, so the document upload pipeline (encryption, content-sniffing,
 * audit) doesn't need to be re-implemented here.
 */
export class UploadAgencyDocumentDto {
  @ApiProperty({ enum: AgencyDocumentType, example: AgencyDocumentType.PAN })
  @IsEnum(AgencyDocumentType)
  type: AgencyDocumentType;

  @ApiProperty({
    example: 'https://cdn.example.com/uploads/agency/pan/abc.webp',
    description: 'Permanent URL returned by `POST /upload/commit`.',
  })
  @IsString()
  @IsUrl({ require_tld: false })
  fileUrl: string;
}

/** Body for `PATCH /agencies/documents/:id/review` (admin). */
export class ReviewAgencyDocumentDto {
  @ApiProperty({ enum: ['APPROVED', 'REJECTED'] })
  @IsEnum({ APPROVED: 'APPROVED', REJECTED: 'REJECTED' })
  decision: 'APPROVED' | 'REJECTED';

  @ApiProperty({ required: false, example: 'PAN number unreadable, please re-upload.' })
  @IsString()
  reviewerNotes?: string;
}
