/**
 * IFollowPolicy — strategy that decides whether a follow / unfollow request
 * is permitted before any DB write happens.
 *
 * Why a strategy?
 *  Follow rules vary by product:
 *   • Public network (default)              — anyone can follow anyone.
 *   • Privacy mode                          — followee must approve via a
 *                                             follow-request workflow.
 *   • Block / mute                          — explicit allow-list / deny-list.
 *   • Rate-limited                          — anti-spam quotas per actor.
 *
 *  Concentrating these rules in a strategy lets FollowService stay agnostic
 *  about which regime is active. Adding a new regime is a strategy class +
 *  one registry entry — never a service-layer edit.
 */
export interface IFollowPolicy {
  /**
   * Asserts the caller (`followerId`) may follow `followingId` *right now*.
   * Implementations MUST throw an ApiError on rejection so the controller
   * surfaces the correct HTTP code and machine-readable error body.
   */
  assertCanFollow(followerId: string, followingId: string): Promise<void>;

  /**
   * Asserts the caller may unfollow. Default policy permits unfollow whenever
   * a forward edge exists — kept as a separate hook so future regimes (e.g.
   * mandatory cool-down before unfollow) can plug in.
   */
  assertCanUnfollow(followerId: string, followingId: string): Promise<void>;
}
