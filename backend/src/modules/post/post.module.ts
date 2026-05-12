import { DynamicModule, Module, Provider, Type } from '@nestjs/common';
import {
  FEED_RANKING_STRATEGY,
  FeedRankingMode,
  HASHTAG_EXTRACTOR,
  HashtagExtractorMode,
  POST_VISIBILITY_POLICY,
  VisibilityPolicyMode,
} from './constants/post.constants';
import { PostController } from './post.controller';
import { PostRepository } from './post.repository';
import { ChronologicalFeedRanking } from './strategies/chronological-feed.ranking';
import { RegexHashtagExtractor } from './strategies/regex-hashtag.extractor';
import { StandardVisibilityPolicy } from './strategies/standard-visibility.policy';
import { CommentService } from './services/comment.service';
import { LikeService } from './services/like.service';
import { PostService } from './services/post.service';
import { IFeedRanking } from './interfaces/feed-ranking.interface';
import { IHashtagExtractor } from './interfaces/hashtag-extractor.interface';
import { IPostVisibilityPolicy } from './interfaces/post-visibility-policy.interface';

/**
 * Post strategy registries — the OCP extension surface.
 *
 * Three independent strategy axes, each picked by its own env switch:
 *   • POST_HASHTAG_MODE    → regex (default)
 *   • POST_VISIBILITY_MODE → standard (default)
 *   • POST_FEED_RANKING    → chronological (default)
 *
 * Adding a new variant on any axis is a class + a registry entry — never a
 * service edit.
 */
type HashtagExtractorClass = Type<IHashtagExtractor>;
type VisibilityPolicyClass = Type<IPostVisibilityPolicy>;
type FeedRankingClass = Type<IFeedRanking>;

const HASHTAG_EXTRACTOR_REGISTRY: Record<HashtagExtractorMode, HashtagExtractorClass> = {
  regex: RegexHashtagExtractor,
};

const VISIBILITY_POLICY_REGISTRY: Record<VisibilityPolicyMode, VisibilityPolicyClass> = {
  standard: StandardVisibilityPolicy,
};

const FEED_RANKING_REGISTRY: Record<FeedRankingMode, FeedRankingClass> = {
  chronological: ChronologicalFeedRanking,
};

/**
 * PostModule — root module for the post graph (posts, comments, likes,
 * hashtags, feeds).
 *
 * Use PostModule.forRoot() in AppModule. The static factory:
 *  - reads POST_HASHTAG_MODE / POST_VISIBILITY_MODE / POST_FEED_RANKING from
 *    process.env (each with a sensible default).
 *  - resolves them through the corresponding registry.
 *  - binds each concrete class to its DI token.
 *
 * Splits PostService / LikeService / CommentService along their natural seams
 * so a change to one lifecycle does not ripple into the other two.
 */
@Module({})
export class PostModule {
  static forRoot(): DynamicModule {
    const HashtagClass = pick(
      HASHTAG_EXTRACTOR_REGISTRY,
      (process.env.POST_HASHTAG_MODE || 'regex') as HashtagExtractorMode,
      'POST_HASHTAG_MODE',
    );
    const VisibilityClass = pick(
      VISIBILITY_POLICY_REGISTRY,
      (process.env.POST_VISIBILITY_MODE || 'standard') as VisibilityPolicyMode,
      'POST_VISIBILITY_MODE',
    );
    const RankingClass = pick(
      FEED_RANKING_REGISTRY,
      (process.env.POST_FEED_RANKING || 'chronological') as FeedRankingMode,
      'POST_FEED_RANKING',
    );

    const providers: Provider[] = [
      PostRepository,
      PostService,
      LikeService,
      CommentService,
      HashtagClass,
      VisibilityClass,
      RankingClass,
      { provide: HASHTAG_EXTRACTOR, useExisting: HashtagClass },
      { provide: POST_VISIBILITY_POLICY, useExisting: VisibilityClass },
      { provide: FEED_RANKING_STRATEGY, useExisting: RankingClass },
    ];

    return {
      module: PostModule,
      controllers: [PostController],
      providers,
      exports: [PostService, LikeService, CommentService, PostRepository],
    };
  }

  /** Convenience — same as forRoot(). */
  static register(): DynamicModule {
    return PostModule.forRoot();
  }
}

function pick<K extends string, T>(registry: Record<K, T>, key: K, envName: string): T {
  const found = registry[key];
  if (!found) {
    throw new Error(
      `PostModule: no implementation registered for ${envName}="${key}". ` +
        `Supported: ${Object.keys(registry).join(', ')}.`,
    );
  }
  return found;
}
