import { DynamicModule, Module, Provider, Type } from '@nestjs/common';
import {
  REVIEW_RATING_AGGREGATOR,
  REVIEW_TARGET_RESOLVERS,
  ReviewAggregatorMode,
} from './constants/review.constants';
import { IRatingAggregator } from './interfaces/rating-aggregator.interface';
import { IReviewTargetResolver } from './interfaces/review-target-resolver.interface';
import { ReviewController } from './review.controller';
import { ReviewRepository } from './review.repository';
import { ReviewService } from './review.service';
import { AgencyTargetResolver } from './strategies/agency-target.resolver';
import { MeanRatingAggregator } from './strategies/mean-rating.aggregator';
import { PackageTargetResolver } from './strategies/package-target.resolver';

/**
 * Target-resolver registry — the headline OCP surface.
 *
 * Adding a new reviewable entity:
 *   1. Add the value to the Prisma `ReviewTarget` enum.
 *   2. Implement IReviewTargetResolver under ./strategies/<name>-target.resolver.ts.
 *   3. Add the class to TARGET_RESOLVER_CLASSES below.
 *
 * Every resolver is bound as its own provider AND aggregated into a single
 * array provider keyed by REVIEW_TARGET_RESOLVERS, so ReviewService receives
 * the full set in its constructor and routes by `resolver.target`.
 */
const TARGET_RESOLVER_CLASSES: Type<IReviewTargetResolver>[] = [
  PackageTargetResolver,
  AgencyTargetResolver,
];

/**
 * Aggregator registry — pluggable rating math.
 *
 * Adding weighted/Bayesian/trimmed-mean variants is a class + a registry entry.
 */
type AggregatorClass = Type<IRatingAggregator>;
const AGGREGATOR_REGISTRY: Record<ReviewAggregatorMode, AggregatorClass> = {
  mean: MeanRatingAggregator,
};

/**
 * ReviewModule — root module for the polymorphic review system.
 *
 * Use ReviewModule.forRoot() in AppModule. The static factory:
 *  - registers every IReviewTargetResolver as its own Nest provider AND as
 *    an array under REVIEW_TARGET_RESOLVERS (multi-provider pattern).
 *  - resolves the IRatingAggregator implementation from REVIEW_AGGREGATOR_MODE.
 *  - binds the aggregator to REVIEW_RATING_AGGREGATOR.
 */
@Module({})
export class ReviewModule {
  static forRoot(): DynamicModule {
    const AggregatorClass = pick(
      AGGREGATOR_REGISTRY,
      (process.env.REVIEW_AGGREGATOR_MODE || 'mean') as ReviewAggregatorMode,
      'REVIEW_AGGREGATOR_MODE',
    );

    const providers: Provider[] = [
      ReviewRepository,
      ReviewService,
      ...TARGET_RESOLVER_CLASSES,
      AggregatorClass,
      {
        provide: REVIEW_TARGET_RESOLVERS,
        useFactory: (...resolvers: IReviewTargetResolver[]) => resolvers,
        inject: TARGET_RESOLVER_CLASSES,
      },
      { provide: REVIEW_RATING_AGGREGATOR, useExisting: AggregatorClass },
    ];

    return {
      module: ReviewModule,
      controllers: [ReviewController],
      providers,
      exports: [ReviewService, ReviewRepository],
    };
  }

  static register(): DynamicModule {
    return ReviewModule.forRoot();
  }
}

function pick<K extends string, T>(registry: Record<K, T>, key: K, envName: string): T {
  const found = registry[key];
  if (!found) {
    throw new Error(
      `ReviewModule: no implementation registered for ${envName}="${key}". ` +
        `Supported: ${Object.keys(registry).join(', ')}.`,
    );
  }
  return found;
}
