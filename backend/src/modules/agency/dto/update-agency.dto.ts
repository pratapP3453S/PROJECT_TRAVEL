import { PartialType, OmitType } from '@nestjs/swagger';
import { CreateAgencyDto } from './create-agency.dto';

/**
 * UpdateAgencyDto — slug is immutable post-creation, all other fields optional.
 */
export class UpdateAgencyDto extends PartialType(OmitType(CreateAgencyDto, ['slug'] as const)) {}
