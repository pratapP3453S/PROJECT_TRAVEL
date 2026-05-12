/**
 * Follow module — DI tokens.
 *
 * The follow policy is exposed via a symbol token so future implementations
 * (block/mute, rate-limited, follow-request flow) can replace the default
 * with a single registry-edit and zero consumer changes.
 */
export const FOLLOW_POLICY = Symbol('FOLLOW_POLICY');

export type FollowPolicyMode = 'open';
