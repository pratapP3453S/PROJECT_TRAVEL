import { DynamicModule, Module, Provider, Type } from '@nestjs/common';
import { AgencyDocumentRepository } from './agency-document.repository';
import { AgencyDocumentService } from './agency-document.service';
import { AgencyController } from './agency.controller';
import { AgencyRepository } from './agency.repository';
import { AgencyService } from './agency.service';
import {
  AGENCY_SLUG_GENERATOR,
  AGENCY_VERIFICATION_POLICY,
  AgencyVerificationMode,
} from './constants/agency.constants';
import { IAgencyVerificationPolicy } from './interfaces/agency-verification-policy.interface';
import { ISlugGenerator } from './interfaces/slug-generator.interface';
import { AutoVerificationPolicy } from './strategies/auto-verification.policy';
import { DefaultSlugGenerator } from './strategies/default-slug.generator';
import { ManualVerificationPolicy } from './strategies/manual-verification.policy';

/**
 * Verification policy registry — the OCP extension point.
 *
 * Adding a new lifecycle (KYC, third-party verification, etc.):
 *   1. Create a class implementing IAgencyVerificationPolicy under
 *      ./strategies/.
 *   2. Add one entry below mapping the AGENCY_VERIFICATION_MODE env value
 *      to the class constructor.
 *
 * AgencyService and AgencyController stay untouched — that is the
 * closed-for-modification half of OCP.
 */
type VerificationPolicyClass = Type<IAgencyVerificationPolicy>;

const VERIFICATION_POLICY_REGISTRY: Record<AgencyVerificationMode, VerificationPolicyClass> = {
  manual: ManualVerificationPolicy,
  auto: AutoVerificationPolicy,
};

/**
 * Slug generator registry — same OCP shape, currently a single entry.
 * To plug in a transliteration-aware (`pinyin`, `unidecode`) generator, add
 * a class implementing ISlugGenerator and an entry here.
 */
type SlugGeneratorClass = Type<ISlugGenerator>;
const SLUG_GENERATOR_REGISTRY: Record<'default', SlugGeneratorClass> = {
  default: DefaultSlugGenerator,
};

/**
 * AgencyModule — root module for tourism agency profiles.
 *
 * Use AgencyModule.forRoot() in AppModule. The static factory:
 *  - reads AGENCY_VERIFICATION_MODE from process.env (default: 'manual')
 *  - looks up the matching class in VERIFICATION_POLICY_REGISTRY
 *  - binds it to the AGENCY_VERIFICATION_POLICY DI token
 *  - binds AGENCY_SLUG_GENERATOR similarly (currently fixed to 'default')
 *
 * Extension flow (add a new policy):
 *  1. Implement IAgencyVerificationPolicy in ./strategies/<name>.policy.ts
 *  2. Add the class to VERIFICATION_POLICY_REGISTRY
 *  3. Set AGENCY_VERIFICATION_MODE=<name> in the target environment
 *
 * No changes to AgencyService / AgencyController / consumers are required.
 */
@Module({})
export class AgencyModule {
  static forRoot(): DynamicModule {
    const mode = (process.env.AGENCY_VERIFICATION_MODE || 'manual') as AgencyVerificationMode;
    const PolicyClass = VERIFICATION_POLICY_REGISTRY[mode];
    if (!PolicyClass) {
      throw new Error(
        `AgencyModule: no policy registered for AGENCY_VERIFICATION_MODE="${mode}". ` +
          `Supported: ${Object.keys(VERIFICATION_POLICY_REGISTRY).join(', ')}.`,
      );
    }
    const SlugGeneratorClass = SLUG_GENERATOR_REGISTRY.default;

    const providers: Provider[] = [
      AgencyRepository,
      AgencyDocumentRepository,
      AgencyService,
      AgencyDocumentService,
      PolicyClass,
      SlugGeneratorClass,
      { provide: AGENCY_VERIFICATION_POLICY, useExisting: PolicyClass },
      { provide: AGENCY_SLUG_GENERATOR, useExisting: SlugGeneratorClass },
    ];

    return {
      module: AgencyModule,
      controllers: [AgencyController],
      providers,
      exports: [
        AgencyService,
        AgencyRepository,
        AgencyDocumentService,
        AgencyDocumentRepository,
      ],
    };
  }

  /** Convenience — same as forRoot(). */
  static register(): DynamicModule {
    return AgencyModule.forRoot();
  }
}
