/**
 * ResponseDefinition — contract for all entries in the Responses registry.
 * Mirrors ErrorDefinition: each entry centralizes the HTTP status code and
 * human-readable message for a given success scenario.
 */
export interface ResponseDefinition {
  message: string;
  statusCode: number;
}

/**
 * Responses — centralized registry of every typed application success response.
 *
 * Responsibility: Single source of truth for success messages and HTTP status
 * codes. All ApiResponse.fromDefinition() calls reference entries from this object.
 *
 * Grouped by domain:
 *  Generic  : common CRUD outcomes
 *  Auth     : register, login, token, logout
 *  User     : user CRUD-level responses
 *  Upload   : file handling responses
 *  Health   : liveness/readiness checks
 *
 * `as const satisfies Record<string, ResponseDefinition>` provides:
 *  - Literal narrowing of message strings (for exhaustive checks)
 *  - Compile-time enforcement that every entry matches ResponseDefinition
 *
 * Used by: ApiResponse (src/common/responses/api.response.ts)
 */
export const Responses = {
  // ─── Generic ────────────────────────────────────────────────────────────
  OK: {
    message: 'Request completed successfully.',
    statusCode: 200,
  },
  CREATED: {
    message: 'Resource created successfully.',
    statusCode: 201,
  },
  DELETED: {
    message: 'Resource deleted successfully.',
    statusCode: 200,
  },

  // ─── Auth ───────────────────────────────────────────────────────────────
  REGISTER_SUCCESS: {
    message: 'Registration successful. Welcome!',
    statusCode: 201,
  },
  LOGIN_SUCCESS: {
    message: 'Login successful.',
    statusCode: 200,
  },
  TOKEN_REFRESHED: {
    message: 'Token refreshed successfully.',
    statusCode: 200,
  },
  LOGOUT_SUCCESS: {
    message: 'Logged out successfully.',
    statusCode: 200,
  },

  // ─── User ───────────────────────────────────────────────────────────────
  USER_FETCHED: {
    message: 'User retrieved successfully.',
    statusCode: 200,
  },
  USERS_FETCHED: {
    message: 'Users retrieved successfully.',
    statusCode: 200,
  },
  PROFILE_FETCHED: {
    message: 'Profile retrieved successfully.',
    statusCode: 200,
  },
  PROFILE_UPDATED: {
    message: 'Profile updated successfully.',
    statusCode: 200,
  },
  USER_UPDATED: {
    message: 'User updated successfully.',
    statusCode: 200,
  },
  USER_DELETED: {
    message: 'User deleted successfully.',
    statusCode: 200,
  },

  // ─── Upload ─────────────────────────────────────────────────────────────
  FILE_UPLOADED: {
    message: 'File uploaded successfully. Use POST /upload/commit to promote to permanent storage.',
    statusCode: 201,
  },
  FILE_COMMITTED: {
    message: 'File committed to permanent storage.',
    statusCode: 200,
  },
  FILE_DELETED: {
    message: 'File deleted successfully.',
    statusCode: 200,
  },

  // ─── Health ─────────────────────────────────────────────────────────────
  HEALTH_OK: {
    message: 'pong',
    statusCode: 200,
  },

  // ─── Agency ─────────────────────────────────────────────────────────────
  AGENCY_CREATED: { message: 'Agency profile created successfully.', statusCode: 201 },
  AGENCY_UPDATED: { message: 'Agency profile updated successfully.', statusCode: 200 },
  AGENCY_FETCHED: { message: 'Agency retrieved successfully.', statusCode: 200 },
  AGENCIES_FETCHED: { message: 'Agencies retrieved successfully.', statusCode: 200 },

  // ─── Posts ──────────────────────────────────────────────────────────────
  POST_CREATED: { message: 'Post created successfully.', statusCode: 201 },
  POST_UPDATED: { message: 'Post updated successfully.', statusCode: 200 },
  POST_DELETED: { message: 'Post deleted successfully.', statusCode: 200 },
  POST_FETCHED: { message: 'Post retrieved successfully.', statusCode: 200 },
  POSTS_FETCHED: { message: 'Posts retrieved successfully.', statusCode: 200 },
  POST_LIKED: { message: 'Post liked.', statusCode: 200 },
  POST_UNLIKED: { message: 'Post unliked.', statusCode: 200 },
  COMMENT_CREATED: { message: 'Comment posted successfully.', statusCode: 201 },
  COMMENT_DELETED: { message: 'Comment deleted successfully.', statusCode: 200 },
  COMMENTS_FETCHED: { message: 'Comments retrieved successfully.', statusCode: 200 },

  // ─── Follows ────────────────────────────────────────────────────────────
  FOLLOW_CREATED: { message: 'You are now following this user.', statusCode: 201 },
  FOLLOW_REMOVED: { message: 'You have unfollowed this user.', statusCode: 200 },
  FOLLOWERS_FETCHED: { message: 'Followers retrieved successfully.', statusCode: 200 },
  FOLLOWING_FETCHED: { message: 'Following list retrieved successfully.', statusCode: 200 },

  // ─── Packages ───────────────────────────────────────────────────────────
  PACKAGE_CREATED: { message: 'Package created successfully.', statusCode: 201 },
  PACKAGE_UPDATED: { message: 'Package updated successfully.', statusCode: 200 },
  PACKAGE_DELETED: { message: 'Package deleted successfully.', statusCode: 200 },
  PACKAGE_FETCHED: { message: 'Package retrieved successfully.', statusCode: 200 },
  PACKAGES_FETCHED: { message: 'Packages retrieved successfully.', statusCode: 200 },

  // ─── Bookings ───────────────────────────────────────────────────────────
  BOOKING_CREATED: { message: 'Booking placed successfully.', statusCode: 201 },
  BOOKING_UPDATED: { message: 'Booking updated successfully.', statusCode: 200 },
  BOOKING_CANCELLED: { message: 'Booking cancelled successfully.', statusCode: 200 },
  BOOKING_FETCHED: { message: 'Booking retrieved successfully.', statusCode: 200 },
  BOOKINGS_FETCHED: { message: 'Bookings retrieved successfully.', statusCode: 200 },

  // ─── Reviews ────────────────────────────────────────────────────────────
  REVIEW_CREATED: { message: 'Review submitted successfully.', statusCode: 201 },
  REVIEW_UPDATED: { message: 'Review updated successfully.', statusCode: 200 },
  REVIEW_DELETED: { message: 'Review deleted successfully.', statusCode: 200 },
  REVIEWS_FETCHED: { message: 'Reviews retrieved successfully.', statusCode: 200 },

  // ─── Email verification / OTP / 2FA ────────────────────────────────────
  VERIFICATION_EMAIL_SENT: { message: 'Verification code sent. Please check your email.', statusCode: 200 },
  EMAIL_VERIFIED: { message: 'Email verified successfully.', statusCode: 200 },
  PASSWORD_RESET_EMAIL_SENT: {
    message: 'If an account exists for that email, a reset code has been sent.',
    statusCode: 200,
  },
  PASSWORD_RESET_SUCCESS: { message: 'Password updated successfully.', statusCode: 200 },
  TWO_FACTOR_ENABLED: { message: 'Two-factor authentication enabled.', statusCode: 200 },
  TWO_FACTOR_DISABLED: { message: 'Two-factor authentication disabled.', statusCode: 200 },
  TWO_FACTOR_OTP_SENT: { message: 'A login code has been sent to your email.', statusCode: 200 },

  // ─── Agency documents / Admin review ───────────────────────────────────
  AGENCY_DOCUMENT_UPLOADED: { message: 'Document uploaded for review.', statusCode: 201 },
  AGENCY_DOCUMENT_REVIEWED: { message: 'Document reviewed.', statusCode: 200 },
  AGENCY_DOCUMENTS_FETCHED: { message: 'Agency documents retrieved successfully.', statusCode: 200 },
  AGENCY_APPROVED: { message: 'Agency approved.', statusCode: 200 },
  AGENCY_REJECTED: { message: 'Agency rejected.', statusCode: 200 },

  // ─── Subscription ──────────────────────────────────────────────────────
  PLANS_FETCHED: { message: 'Subscription plans retrieved successfully.', statusCode: 200 },
  SUBSCRIPTION_FETCHED: { message: 'Subscription retrieved successfully.', statusCode: 200 },
  SUBSCRIPTION_CHECKOUT_CREATED: {
    message: 'Subscription checkout created. Complete the payment to activate.',
    statusCode: 201,
  },
  SUBSCRIPTION_ACTIVATED: { message: 'Subscription activated.', statusCode: 200 },
  SUBSCRIPTION_CANCELLED: { message: 'Subscription cancelled.', statusCode: 200 },

  // ─── Wallet ────────────────────────────────────────────────────────────
  WALLET_FETCHED: { message: 'Wallet retrieved successfully.', statusCode: 200 },
  WALLET_TRANSACTIONS_FETCHED: {
    message: 'Wallet transactions retrieved successfully.',
    statusCode: 200,
  },
  WALLET_TOPUP_CREATED: {
    message: 'Top-up checkout created. Complete the payment to credit the wallet.',
    statusCode: 201,
  },

  // ─── Payment ───────────────────────────────────────────────────────────
  PAYMENT_INTENT_CREATED: { message: 'Payment intent created.', statusCode: 201 },
  PAYMENT_VERIFIED: { message: 'Payment verified.', statusCode: 200 },
  PAYMENT_WEBHOOK_OK: { message: 'Webhook acknowledged.', statusCode: 200 },

  // ─── Admin jobs / queues ───────────────────────────────────────────────
  JOB_TRIGGERED: { message: 'Job enqueued.', statusCode: 202 },
  QUEUE_STATUS_FETCHED: { message: 'Queue status retrieved.', statusCode: 200 },
  QUEUE_JOB_RETRIED: { message: 'Failed job retried.', statusCode: 200 },
} as const satisfies Record<string, ResponseDefinition>;

export type ResponseKey = keyof typeof Responses;
