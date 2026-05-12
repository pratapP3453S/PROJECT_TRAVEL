import { DynamicModule, Module, Provider, Type } from '@nestjs/common';
import { FOLLOW_POLICY, FollowPolicyMode } from './constants/follow.constants';
import { FollowController } from './follow.controller';
import { FollowRepository } from './follow.repository';
import { FollowService } from './follow.service';
import { IFollowPolicy } from './interfaces/follow-policy.interface';
import { OpenFollowPolicy } from './strategies/open-follow.policy';

/**
 * Follow policy registry — the OCP extension point.
 *
 * Adding a follow-request workflow, block / mute, or rate-limited policy is:
 *   1. Implement IFollowPolicy in ./strategies/<name>.policy.ts
 *   2. Add ONE entry to FOLLOW_POLICY_REGISTRY mapping the env value
 *      to the class.
 *   3. Set FOLLOW_POLICY_MODE=<name> in the target environment.
 *
 * FollowService and FollowController stay untouched.
 */
type FollowPolicyClass = Type<IFollowPolicy>;

const FOLLOW_POLICY_REGISTRY: Record<FollowPolicyMode, FollowPolicyClass> = {
  open: OpenFollowPolicy,
  // request: RequestFollowPolicy,
  // blocked: BlockedFollowPolicy,
};

/**
 * FollowModule — root module for the follow graph.
 *
 * Use FollowModule.forRoot() in AppModule. The static factory:
 *  - reads FOLLOW_POLICY_MODE from process.env (default: 'open')
 *  - looks up the matching class in FOLLOW_POLICY_REGISTRY
 *  - binds it to the FOLLOW_POLICY DI token
 */
@Module({})
export class FollowModule {
  static forRoot(): DynamicModule {
    const mode = (process.env.FOLLOW_POLICY_MODE || 'open') as FollowPolicyMode;
    const PolicyClass = FOLLOW_POLICY_REGISTRY[mode];
    if (!PolicyClass) {
      throw new Error(
        `FollowModule: no policy registered for FOLLOW_POLICY_MODE="${mode}". ` +
          `Supported: ${Object.keys(FOLLOW_POLICY_REGISTRY).join(', ')}.`,
      );
    }

    const providers: Provider[] = [
      FollowRepository,
      FollowService,
      PolicyClass,
      { provide: FOLLOW_POLICY, useExisting: PolicyClass },
    ];

    return {
      module: FollowModule,
      controllers: [FollowController],
      providers,
      exports: [FollowService, FollowRepository],
    };
  }

  /** Convenience — same as forRoot(). */
  static register(): DynamicModule {
    return FollowModule.forRoot();
  }
}
