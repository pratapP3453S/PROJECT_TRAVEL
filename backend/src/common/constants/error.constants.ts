/**
 * ErrorDefinition — contract for all entries in the Errors registry.
 * Each definition produces a machine-readable code, human-readable message,
 * HTTP status, and an error name for the JSON response envelope.
 */
export interface ErrorDefinition {
  code: string;
  message: string;
  statusCode: number;
  name: string;
}

/**
 * Errors — centralized registry of every typed application error.
 *
 * Responsibility: Single source of truth for error codes, messages, and HTTP
 * status codes. All ApiError factory shortcuts (e.g. ApiError.userNotFound())
 * and ApiError.fromDefinition() calls reference entries from this object.
 *
 * Grouped by domain:
 *  Generic   : 400, 401, 403, 404, 409, 422, 429, 500
 *  Auth      : credential failures, token errors, account status
 *  User      : user CRUD-level errors
 *  Upload    : file handling errors
 *
 * `as const satisfies Record<string, ErrorDefinition>` provides:
 *  - Literal narrowing of code/name strings (for exhaustive checks)
 *  - Compile-time enforcement that every entry matches ErrorDefinition
 *
 * Used by: ApiError (src/common/errors/api.error.ts)
 */
export const Errors = {
  // ─── Generic ────────────────────────────────────────────────────────────
  INTERNAL_SERVER_ERROR: {
    code: 'ERR_INTERNAL_SERVER',
    message: 'An unexpected error occurred. Please try again later.',
    statusCode: 500,
    name: 'InternalServerError',
  },
  BAD_REQUEST: {
    code: 'ERR_BAD_REQUEST',
    message: 'The request is invalid or malformed.',
    statusCode: 400,
    name: 'BadRequestError',
  },
  VALIDATION_FAILED: {
    code: 'ERR_VALIDATION_FAILED',
    message: 'The request contains invalid data.',
    statusCode: 422,
    name: 'ValidationError',
  },
  NOT_FOUND: {
    code: 'ERR_NOT_FOUND',
    message: 'The requested resource was not found.',
    statusCode: 404,
    name: 'NotFoundError',
  },
  UNAUTHORIZED: {
    code: 'ERR_UNAUTHORIZED',
    message: 'Authentication is required to access this resource.',
    statusCode: 401,
    name: 'UnauthorizedError',
  },
  FORBIDDEN: {
    code: 'ERR_FORBIDDEN',
    message: 'You do not have permission to access this resource.',
    statusCode: 403,
    name: 'ForbiddenError',
  },
  CONFLICT: {
    code: 'ERR_CONFLICT',
    message: 'The request conflicts with the current state of the resource.',
    statusCode: 409,
    name: 'ConflictError',
  },
  TOO_MANY_REQUESTS: {
    code: 'ERR_TOO_MANY_REQUESTS',
    message: 'Too many requests. Please slow down.',
    statusCode: 429,
    name: 'TooManyRequestsError',
  },

  // ─── Auth ───────────────────────────────────────────────────────────────
  INVALID_CREDENTIALS: {
    code: 'ERR_INVALID_CREDENTIALS',
    message: 'Invalid email or password.',
    statusCode: 401,
    name: 'InvalidCredentialsError',
  },
  TOKEN_EXPIRED: {
    code: 'ERR_TOKEN_EXPIRED',
    message: 'Your session has expired. Please log in again.',
    statusCode: 401,
    name: 'TokenExpiredError',
  },
  TOKEN_INVALID: {
    code: 'ERR_TOKEN_INVALID',
    message: 'The provided token is invalid.',
    statusCode: 401,
    name: 'TokenInvalidError',
  },
  REFRESH_TOKEN_INVALID: {
    code: 'ERR_REFRESH_TOKEN_INVALID',
    message: 'Refresh token is invalid or has expired.',
    statusCode: 401,
    name: 'RefreshTokenInvalidError',
  },
  EMAIL_NOT_VERIFIED: {
    code: 'ERR_EMAIL_NOT_VERIFIED',
    message: 'Please verify your email address before logging in.',
    statusCode: 403,
    name: 'EmailNotVerifiedError',
  },
  ACCOUNT_SUSPENDED: {
    code: 'ERR_ACCOUNT_SUSPENDED',
    message: 'Your account has been suspended. Please contact support.',
    statusCode: 403,
    name: 'AccountSuspendedError',
  },
  ACCOUNT_INACTIVE: {
    code: 'ERR_ACCOUNT_INACTIVE',
    message: 'Your account is inactive.',
    statusCode: 403,
    name: 'AccountInactiveError',
  },

  // ─── User ───────────────────────────────────────────────────────────────
  USER_NOT_FOUND: {
    code: 'ERR_USER_NOT_FOUND',
    message: 'User not found.',
    statusCode: 404,
    name: 'UserNotFoundError',
  },
  EMAIL_ALREADY_EXISTS: {
    code: 'ERR_EMAIL_ALREADY_EXISTS',
    message: 'An account with this email already exists.',
    statusCode: 409,
    name: 'EmailAlreadyExistsError',
  },
  INVALID_PASSWORD: {
    code: 'ERR_INVALID_PASSWORD',
    message: 'Current password is incorrect.',
    statusCode: 400,
    name: 'InvalidPasswordError',
  },

  // ─── Upload ─────────────────────────────────────────────────────────────
  FILE_NOT_UPLOADED: {
    code: 'ERR_FILE_NOT_UPLOADED',
    message: 'No file was provided in the request.',
    statusCode: 400,
    name: 'FileNotUploadedError',
  },
  FILE_URL_REQUIRED: {
    code: 'ERR_FILE_URL_REQUIRED',
    message: 'File URL is required.',
    statusCode: 400,
    name: 'FileUrlRequiredError',
  },
  FILE_NOT_FOUND: {
    code: 'ERR_FILE_NOT_FOUND',
    message: 'File not found or already deleted.',
    statusCode: 404,
    name: 'FileNotFoundError',
  },
  FILE_TOO_LARGE: {
    code: 'ERR_FILE_TOO_LARGE',
    message: 'File size exceeds the maximum allowed limit.',
    statusCode: 413,
    name: 'FileTooLargeError',
  },
  INVALID_FILE_TYPE: {
    code: 'ERR_INVALID_FILE_TYPE',
    message: 'The uploaded file type is not allowed.',
    statusCode: 415,
    name: 'InvalidFileTypeError',
  },

  // ─── Idempotency ────────────────────────────────────────────────────────
  DUPLICATE_REQUEST: {
    code: 'ERR_DUPLICATE_REQUEST',
    message: 'A duplicate request was detected. Please wait before retrying.',
    statusCode: 409,
    name: 'DuplicateRequestError',
  },
  IDEMPOTENCY_KEY_MISMATCH: {
    code: 'ERR_IDEMPOTENCY_KEY_MISMATCH',
    message: 'This Idempotency-Key was already used with a different request payload.',
    statusCode: 422,
    name: 'IdempotencyKeyMismatchError',
  },

  // ─── Agency ─────────────────────────────────────────────────────────────
  AGENCY_NOT_FOUND: {
    code: 'ERR_AGENCY_NOT_FOUND',
    message: 'Agency not found.',
    statusCode: 404,
    name: 'AgencyNotFoundError',
  },
  AGENCY_ALREADY_EXISTS: {
    code: 'ERR_AGENCY_ALREADY_EXISTS',
    message: 'This user already owns an agency profile.',
    statusCode: 409,
    name: 'AgencyAlreadyExistsError',
  },
  AGENCY_SLUG_TAKEN: {
    code: 'ERR_AGENCY_SLUG_TAKEN',
    message: 'An agency with this slug already exists.',
    statusCode: 409,
    name: 'AgencySlugTakenError',
  },
  AGENCY_NOT_VERIFIED: {
    code: 'ERR_AGENCY_NOT_VERIFIED',
    message: 'Your agency must be verified before performing this action.',
    statusCode: 403,
    name: 'AgencyNotVerifiedError',
  },

  // ─── Post / Comment / Like ──────────────────────────────────────────────
  POST_NOT_FOUND: {
    code: 'ERR_POST_NOT_FOUND',
    message: 'Post not found.',
    statusCode: 404,
    name: 'PostNotFoundError',
  },
  COMMENT_NOT_FOUND: {
    code: 'ERR_COMMENT_NOT_FOUND',
    message: 'Comment not found.',
    statusCode: 404,
    name: 'CommentNotFoundError',
  },
  POST_ALREADY_LIKED: {
    code: 'ERR_POST_ALREADY_LIKED',
    message: 'You have already liked this post.',
    statusCode: 409,
    name: 'PostAlreadyLikedError',
  },
  POST_NOT_LIKED: {
    code: 'ERR_POST_NOT_LIKED',
    message: 'You have not liked this post.',
    statusCode: 409,
    name: 'PostNotLikedError',
  },

  // ─── Follow ─────────────────────────────────────────────────────────────
  CANNOT_FOLLOW_SELF: {
    code: 'ERR_CANNOT_FOLLOW_SELF',
    message: 'You cannot follow yourself.',
    statusCode: 400,
    name: 'CannotFollowSelfError',
  },
  ALREADY_FOLLOWING: {
    code: 'ERR_ALREADY_FOLLOWING',
    message: 'You are already following this user.',
    statusCode: 409,
    name: 'AlreadyFollowingError',
  },
  NOT_FOLLOWING: {
    code: 'ERR_NOT_FOLLOWING',
    message: 'You are not following this user.',
    statusCode: 409,
    name: 'NotFollowingError',
  },

  // ─── Package ────────────────────────────────────────────────────────────
  PACKAGE_NOT_FOUND: {
    code: 'ERR_PACKAGE_NOT_FOUND',
    message: 'Package not found.',
    statusCode: 404,
    name: 'PackageNotFoundError',
  },
  PACKAGE_NOT_PUBLISHED: {
    code: 'ERR_PACKAGE_NOT_PUBLISHED',
    message: 'This package is not currently available for booking.',
    statusCode: 409,
    name: 'PackageNotPublishedError',
  },
  PACKAGE_SLUG_TAKEN: {
    code: 'ERR_PACKAGE_SLUG_TAKEN',
    message: 'A package with this slug already exists.',
    statusCode: 409,
    name: 'PackageSlugTakenError',
  },

  // ─── Booking ────────────────────────────────────────────────────────────
  BOOKING_NOT_FOUND: {
    code: 'ERR_BOOKING_NOT_FOUND',
    message: 'Booking not found.',
    statusCode: 404,
    name: 'BookingNotFoundError',
  },
  BOOKING_NOT_CANCELLABLE: {
    code: 'ERR_BOOKING_NOT_CANCELLABLE',
    message: 'This booking can no longer be cancelled.',
    statusCode: 409,
    name: 'BookingNotCancellableError',
  },
  BOOKING_INVALID_STATUS_TRANSITION: {
    code: 'ERR_BOOKING_INVALID_STATUS_TRANSITION',
    message: 'The requested booking status transition is not allowed.',
    statusCode: 409,
    name: 'BookingInvalidStatusTransitionError',
  },

  // ─── Review ─────────────────────────────────────────────────────────────
  REVIEW_NOT_FOUND: {
    code: 'ERR_REVIEW_NOT_FOUND',
    message: 'Review not found.',
    statusCode: 404,
    name: 'ReviewNotFoundError',
  },
  REVIEW_ALREADY_EXISTS: {
    code: 'ERR_REVIEW_ALREADY_EXISTS',
    message: 'You have already reviewed this item.',
    statusCode: 409,
    name: 'ReviewAlreadyExistsError',
  },
  REVIEW_TARGET_INVALID: {
    code: 'ERR_REVIEW_TARGET_INVALID',
    message: 'The review target is invalid or does not exist.',
    statusCode: 400,
    name: 'ReviewTargetInvalidError',
  },

  // ─── Authorization (resource ownership) ────────────────────────────────
  RESOURCE_OWNERSHIP_REQUIRED: {
    code: 'ERR_RESOURCE_OWNERSHIP_REQUIRED',
    message: 'You do not own this resource.',
    statusCode: 403,
    name: 'ResourceOwnershipError',
  },

  // ─── OTP / 2FA / verification ──────────────────────────────────────────
  OTP_INVALID: {
    code: 'ERR_OTP_INVALID',
    message: 'The code is invalid or has expired.',
    statusCode: 401,
    name: 'OtpInvalidError',
  },
  OTP_EXPIRED: {
    code: 'ERR_OTP_EXPIRED',
    message: 'The code has expired. Request a new one.',
    statusCode: 401,
    name: 'OtpExpiredError',
  },
  OTP_THROTTLED: {
    code: 'ERR_OTP_THROTTLED',
    message: 'Please wait before requesting another code.',
    statusCode: 429,
    name: 'OtpThrottledError',
  },
  EMAIL_ALREADY_VERIFIED: {
    code: 'ERR_EMAIL_ALREADY_VERIFIED',
    message: 'This email is already verified.',
    statusCode: 409,
    name: 'EmailAlreadyVerifiedError',
  },
  TWO_FACTOR_REQUIRED: {
    code: 'ERR_TWO_FACTOR_REQUIRED',
    message: 'Two-factor verification is required to complete sign-in.',
    statusCode: 401,
    name: 'TwoFactorRequiredError',
  },
  TWO_FACTOR_NOT_ENABLED: {
    code: 'ERR_TWO_FACTOR_NOT_ENABLED',
    message: 'Two-factor authentication is not enabled for this account.',
    statusCode: 409,
    name: 'TwoFactorNotEnabledError',
  },
  TWO_FACTOR_ALREADY_ENABLED: {
    code: 'ERR_TWO_FACTOR_ALREADY_ENABLED',
    message: 'Two-factor authentication is already enabled.',
    statusCode: 409,
    name: 'TwoFactorAlreadyEnabledError',
  },
  ACCOUNT_LOCKED: {
    code: 'ERR_ACCOUNT_LOCKED',
    message: 'Account temporarily locked due to too many failed sign-in attempts.',
    statusCode: 423,
    name: 'AccountLockedError',
  },

  // ─── Agency document workflow ──────────────────────────────────────────
  AGENCY_DOCUMENT_NOT_FOUND: {
    code: 'ERR_AGENCY_DOCUMENT_NOT_FOUND',
    message: 'Agency document not found.',
    statusCode: 404,
    name: 'AgencyDocumentNotFoundError',
  },
  AGENCY_DOCUMENT_INVALID_STATUS: {
    code: 'ERR_AGENCY_DOCUMENT_INVALID_STATUS',
    message: 'The requested document status transition is not allowed.',
    statusCode: 409,
    name: 'AgencyDocumentInvalidStatusError',
  },

  // ─── Subscription / billing ────────────────────────────────────────────
  SUBSCRIPTION_PLAN_NOT_FOUND: {
    code: 'ERR_SUBSCRIPTION_PLAN_NOT_FOUND',
    message: 'Subscription plan not found.',
    statusCode: 404,
    name: 'SubscriptionPlanNotFoundError',
  },
  SUBSCRIPTION_NOT_FOUND: {
    code: 'ERR_SUBSCRIPTION_NOT_FOUND',
    message: 'No active subscription found.',
    statusCode: 404,
    name: 'SubscriptionNotFoundError',
  },
  SUBSCRIPTION_REQUIRED: {
    code: 'ERR_SUBSCRIPTION_REQUIRED',
    message: 'An active subscription is required to perform this action.',
    statusCode: 402,
    name: 'SubscriptionRequiredError',
  },
  SUBSCRIPTION_PAST_DUE: {
    code: 'ERR_SUBSCRIPTION_PAST_DUE',
    message: 'Your subscription is past due. Settle the outstanding amount to continue.',
    statusCode: 402,
    name: 'SubscriptionPastDueError',
  },
  PACKAGE_LIMIT_REACHED: {
    code: 'ERR_PACKAGE_LIMIT_REACHED',
    message: 'You have reached your active-package limit for this plan.',
    statusCode: 403,
    name: 'PackageLimitReachedError',
  },
  PACKAGE_UPLOAD_COOLDOWN: {
    code: 'ERR_PACKAGE_UPLOAD_COOLDOWN',
    message: 'You are uploading too quickly for your plan. Try again later.',
    statusCode: 429,
    name: 'PackageUploadCooldownError',
  },

  // ─── Wallet ────────────────────────────────────────────────────────────
  WALLET_NOT_FOUND: {
    code: 'ERR_WALLET_NOT_FOUND',
    message: 'Wallet not found.',
    statusCode: 404,
    name: 'WalletNotFoundError',
  },
  WALLET_INSUFFICIENT_FUNDS: {
    code: 'ERR_WALLET_INSUFFICIENT_FUNDS',
    message: 'Wallet balance is insufficient for this transaction.',
    statusCode: 402,
    name: 'WalletInsufficientFundsError',
  },

  // ─── Payment ───────────────────────────────────────────────────────────
  PAYMENT_NOT_FOUND: {
    code: 'ERR_PAYMENT_NOT_FOUND',
    message: 'Payment record not found.',
    statusCode: 404,
    name: 'PaymentNotFoundError',
  },
  PAYMENT_PROVIDER_FAILED: {
    code: 'ERR_PAYMENT_PROVIDER_FAILED',
    message: 'The payment gateway returned an error.',
    statusCode: 502,
    name: 'PaymentProviderFailedError',
  },
  PAYMENT_VERIFICATION_FAILED: {
    code: 'ERR_PAYMENT_VERIFICATION_FAILED',
    message: 'Payment verification failed. The signature did not match.',
    statusCode: 400,
    name: 'PaymentVerificationFailedError',
  },
  PAYMENT_ALREADY_PROCESSED: {
    code: 'ERR_PAYMENT_ALREADY_PROCESSED',
    message: 'This payment has already been processed.',
    statusCode: 409,
    name: 'PaymentAlreadyProcessedError',
  },
} as const satisfies Record<string, ErrorDefinition>;

export type ErrorKey = keyof typeof Errors;
