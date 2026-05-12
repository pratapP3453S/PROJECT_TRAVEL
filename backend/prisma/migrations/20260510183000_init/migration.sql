System.Management.Automation.RemoteException
-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "public"."AgencyDocumentStatus" AS ENUM ('PENDING_REVIEW', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "public"."AgencyDocumentType" AS ENUM ('PAN', 'AADHAAR', 'GST', 'BUSINESS_REGISTRATION', 'TOURISM_LICENSE', 'BANK_PROOF');

-- CreateEnum
CREATE TYPE "public"."AgencyStatus" AS ENUM ('PENDING_VERIFICATION', 'VERIFIED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "public"."BookingStatus" AS ENUM ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "public"."DocumentFormat" AS ENUM ('PDF', 'CSV', 'EXCEL');

-- CreateEnum
CREATE TYPE "public"."DocumentType" AS ENUM ('BOOKING_INVOICE', 'AGENCY_REPORT', 'PACKAGE_EXPORT', 'ANALYTICS_EXPORT', 'PLATFORM_REPORT');

-- CreateEnum
CREATE TYPE "public"."ExportJobStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "public"."OtpPurpose" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET', 'LOGIN_2FA');

-- CreateEnum
CREATE TYPE "public"."PackageStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "public"."PaymentMethod" AS ENUM ('CARD', 'UPI', 'NETBANKING', 'WALLET', 'OTHER');

-- CreateEnum
CREATE TYPE "public"."PaymentProvider" AS ENUM ('MOCK', 'STRIPE', 'RAZORPAY');

-- CreateEnum
CREATE TYPE "public"."PaymentPurpose" AS ENUM ('SUBSCRIPTION', 'WALLET_TOPUP', 'BOOKING');

-- CreateEnum
CREATE TYPE "public"."PaymentStatus" AS ENUM ('PENDING', 'REQUIRES_ACTION', 'SUCCEEDED', 'FAILED', 'CANCELLED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "public"."PostVisibility" AS ENUM ('PUBLIC', 'FOLLOWERS', 'PRIVATE');

-- CreateEnum
CREATE TYPE "public"."ReviewTarget" AS ENUM ('PACKAGE', 'AGENCY');

-- CreateEnum
CREATE TYPE "public"."Role" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'USER', 'AGENCY', 'TRAVELER');

-- CreateEnum
CREATE TYPE "public"."SubscriptionPlanCode" AS ENUM ('STARTER', 'GROWTH', 'PROFESSIONAL', 'ENTERPRISE');

-- CreateEnum
CREATE TYPE "public"."SubscriptionStatus" AS ENUM ('ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED', 'TRIALING');

-- CreateEnum
CREATE TYPE "public"."UploadStatus" AS ENUM ('PENDING', 'PROCESSED', 'FAILED');

-- CreateEnum
CREATE TYPE "public"."UserStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION');

-- CreateEnum
CREATE TYPE "public"."WalletOwnerType" AS ENUM ('USER', 'AGENCY', 'PLATFORM');

-- CreateEnum
CREATE TYPE "public"."WalletTransactionCategory" AS ENUM ('BOOKING_PAYOUT', 'BOOKING_PAYMENT', 'PLATFORM_FEE', 'SUBSCRIPTION_CHARGE', 'REFUND', 'WITHDRAWAL', 'TOPUP', 'ADJUSTMENT', 'REFERRAL_REWARD');

-- CreateEnum
CREATE TYPE "public"."WalletTransactionType" AS ENUM ('CREDIT', 'DEBIT');

-- CreateTable
CREATE TABLE "public"."agencies" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "logo" TEXT,
    "cover_image" TEXT,
    "website" TEXT,
    "contact_email" TEXT NOT NULL,
    "contact_phone" TEXT NOT NULL,
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "country" TEXT,
    "status" "public"."AgencyStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "rating_average" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rating_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "agencies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."agency_documents" (
    "id" TEXT NOT NULL,
    "agency_id" TEXT NOT NULL,
    "type" "public"."AgencyDocumentType" NOT NULL,
    "file_url" TEXT NOT NULL,
    "status" "public"."AgencyDocumentStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "reviewer_notes" TEXT,
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "agency_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."agency_subscriptions" (
    "id" TEXT NOT NULL,
    "agency_id" TEXT NOT NULL,
    "plan_id" TEXT NOT NULL,
    "status" "public"."SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "cancelled_at" TIMESTAMP(3),
    "auto_renew" BOOLEAN NOT NULL DEFAULT true,
    "last_payment_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "agency_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."analytics_snapshots" (
    "id" TEXT NOT NULL,
    "dimension" TEXT NOT NULL,
    "entity_id" TEXT,
    "period" TEXT NOT NULL,
    "snapshot_at" TIMESTAMP(3) NOT NULL,
    "payload" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."audit_logs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "resource" TEXT,
    "resource_id" TEXT,
    "metadata" JSONB,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."bookings" (
    "id" TEXT NOT NULL,
    "package_id" TEXT NOT NULL,
    "traveler_id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "status" "public"."BookingStatus" NOT NULL DEFAULT 'PENDING',
    "travel_date" TIMESTAMP(3) NOT NULL,
    "group_size" INTEGER NOT NULL DEFAULT 1,
    "total_amount" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "customizations" JSONB,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."comments" (
    "id" TEXT NOT NULL,
    "post_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "parent_id" TEXT,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."export_jobs" (
    "id" TEXT NOT NULL,
    "requested_by_id" TEXT NOT NULL,
    "type" "public"."DocumentType" NOT NULL,
    "format" "public"."DocumentFormat" NOT NULL,
    "filters" JSONB,
    "status" "public"."ExportJobStatus" NOT NULL DEFAULT 'QUEUED',
    "error_message" TEXT,
    "document_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "export_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."follows" (
    "id" TEXT NOT NULL,
    "follower_id" TEXT NOT NULL,
    "following_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "follows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."generated_documents" (
    "id" TEXT NOT NULL,
    "type" "public"."DocumentType" NOT NULL,
    "format" "public"."DocumentFormat" NOT NULL,
    "owner_id" TEXT NOT NULL,
    "owner_type" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "size_bytes" INTEGER,
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generated_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."hashtags" (
    "id" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hashtags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."idempotency_records" (
    "id" TEXT NOT NULL,
    "idempotency_key" TEXT,
    "request_hash" TEXT NOT NULL,
    "status_code" INTEGER NOT NULL,
    "response_body" JSONB NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."likes" (
    "id" TEXT NOT NULL,
    "post_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "likes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."packages" (
    "id" TEXT NOT NULL,
    "agency_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "summary" TEXT,
    "description" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "duration_days" INTEGER NOT NULL,
    "destinations" TEXT[],
    "images" TEXT[],
    "itinerary" JSONB,
    "inclusions" TEXT[],
    "exclusions" TEXT[],
    "max_group_size" INTEGER NOT NULL DEFAULT 20,
    "status" "public"."PackageStatus" NOT NULL DEFAULT 'DRAFT',
    "rating_average" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rating_count" INTEGER NOT NULL DEFAULT 0,
    "booking_count" INTEGER NOT NULL DEFAULT 0,
    "published_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."payments" (
    "id" TEXT NOT NULL,
    "provider" "public"."PaymentProvider" NOT NULL,
    "provider_ref" TEXT,
    "owner_user_id" TEXT NOT NULL,
    "purpose" "public"."PaymentPurpose" NOT NULL,
    "reference_type" TEXT NOT NULL,
    "reference_id" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "method" "public"."PaymentMethod",
    "status" "public"."PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "gateway_payload" JSONB,
    "webhook_signature" TEXT,
    "failure_reason" TEXT,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."post_hashtags" (
    "post_id" TEXT NOT NULL,
    "hashtag_id" TEXT NOT NULL,

    CONSTRAINT "post_hashtags_pkey" PRIMARY KEY ("post_id","hashtag_id")
);

-- CreateTable
CREATE TABLE "public"."posts" (
    "id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "images" TEXT[],
    "location" TEXT,
    "visibility" "public"."PostVisibility" NOT NULL DEFAULT 'PUBLIC',
    "like_count" INTEGER NOT NULL DEFAULT 0,
    "comment_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."reviews" (
    "id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "target_type" "public"."ReviewTarget" NOT NULL,
    "target_id" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "title" TEXT,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."subscription_plans" (
    "id" TEXT NOT NULL,
    "code" "public"."SubscriptionPlanCode" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "price" DECIMAL(10,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "duration_days" INTEGER NOT NULL DEFAULT 30,
    "package_upload_cooldown_hours" INTEGER NOT NULL DEFAULT 0,
    "max_active_packages" INTEGER NOT NULL DEFAULT 3,
    "package_active_days" INTEGER NOT NULL DEFAULT 30,
    "commission_percent" DECIMAL(5,2) NOT NULL DEFAULT 10,
    "platform_fee_flat" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "is_public" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscription_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."uploads" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" "public"."UploadStatus" NOT NULL DEFAULT 'PENDING',
    "temp_url" TEXT,
    "permanent_url" TEXT,
    "server_filename" TEXT NOT NULL,
    "original_filename" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "is_encrypted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "uploads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "phone" TEXT,
    "avatar" TEXT,
    "role" "public"."Role" NOT NULL DEFAULT 'TRAVELER',
    "status" "public"."UserStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "email_verified_at" TIMESTAMP(3),
    "last_login_at" TIMESTAMP(3),
    "refresh_token" TEXT,
    "password_reset_token" TEXT,
    "password_reset_expiry" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "bio" TEXT,
    "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
    "location" TEXT,
    "locked_until" TIMESTAMP(3),
    "two_factor_enabled" BOOLEAN NOT NULL DEFAULT false,
    "username" TEXT,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."wallet_transactions" (
    "id" TEXT NOT NULL,
    "wallet_id" TEXT NOT NULL,
    "type" "public"."WalletTransactionType" NOT NULL,
    "category" "public"."WalletTransactionCategory" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "balance_after" DECIMAL(14,2) NOT NULL,
    "reference_type" TEXT,
    "reference_id" TEXT,
    "description" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wallet_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."wallets" (
    "id" TEXT NOT NULL,
    "owner_type" "public"."WalletOwnerType" NOT NULL,
    "owner_id" TEXT NOT NULL,
    "balance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wallets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "agencies_owner_id_key" ON "public"."agencies"("owner_id" ASC);

-- CreateIndex
CREATE INDEX "agencies_slug_idx" ON "public"."agencies"("slug" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "agencies_slug_key" ON "public"."agencies"("slug" ASC);

-- CreateIndex
CREATE INDEX "agencies_status_idx" ON "public"."agencies"("status" ASC);

-- CreateIndex
CREATE INDEX "idx_agencies_deleted_at" ON "public"."agencies"("deleted_at" ASC);

-- CreateIndex
CREATE INDEX "agency_documents_status_idx" ON "public"."agency_documents"("status" ASC);

-- CreateIndex
CREATE INDEX "idx_agency_documents_deleted_at" ON "public"."agency_documents"("deleted_at" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "uq_agency_documents_agency_type" ON "public"."agency_documents"("agency_id" ASC, "type" ASC);

-- CreateIndex
CREATE INDEX "agency_subscriptions_agency_id_idx" ON "public"."agency_subscriptions"("agency_id" ASC);

-- CreateIndex
CREATE INDEX "agency_subscriptions_expires_at_idx" ON "public"."agency_subscriptions"("expires_at" ASC);

-- CreateIndex
CREATE INDEX "agency_subscriptions_status_idx" ON "public"."agency_subscriptions"("status" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "uq_one_active_subscription_per_agency" ON "public"."agency_subscriptions"("agency_id" ASC, "status" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "analytics_snapshots_dimension_entity_id_period_snapshot_at_key" ON "public"."analytics_snapshots"("dimension" ASC, "entity_id" ASC, "period" ASC, "snapshot_at" ASC);

-- CreateIndex
CREATE INDEX "analytics_snapshots_dimension_entity_id_snapshot_at_idx" ON "public"."analytics_snapshots"("dimension" ASC, "entity_id" ASC, "snapshot_at" ASC);

-- CreateIndex
CREATE INDEX "audit_logs_action_idx" ON "public"."audit_logs"("action" ASC);

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "public"."audit_logs"("created_at" ASC);

-- CreateIndex
CREATE INDEX "audit_logs_user_id_idx" ON "public"."audit_logs"("user_id" ASC);

-- CreateIndex
CREATE INDEX "bookings_package_id_idx" ON "public"."bookings"("package_id" ASC);

-- CreateIndex
CREATE INDEX "bookings_reference_idx" ON "public"."bookings"("reference" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "bookings_reference_key" ON "public"."bookings"("reference" ASC);

-- CreateIndex
CREATE INDEX "bookings_status_idx" ON "public"."bookings"("status" ASC);

-- CreateIndex
CREATE INDEX "bookings_traveler_id_idx" ON "public"."bookings"("traveler_id" ASC);

-- CreateIndex
CREATE INDEX "comments_author_id_idx" ON "public"."comments"("author_id" ASC);

-- CreateIndex
CREATE INDEX "comments_parent_id_idx" ON "public"."comments"("parent_id" ASC);

-- CreateIndex
CREATE INDEX "comments_post_id_idx" ON "public"."comments"("post_id" ASC);

-- CreateIndex
CREATE INDEX "idx_comments_deleted_at" ON "public"."comments"("deleted_at" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "export_jobs_document_id_key" ON "public"."export_jobs"("document_id" ASC);

-- CreateIndex
CREATE INDEX "export_jobs_requested_by_id_status_idx" ON "public"."export_jobs"("requested_by_id" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "export_jobs_status_created_at_idx" ON "public"."export_jobs"("status" ASC, "created_at" ASC);

-- CreateIndex
CREATE INDEX "follows_following_id_idx" ON "public"."follows"("following_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "uq_follows_pair" ON "public"."follows"("follower_id" ASC, "following_id" ASC);

-- CreateIndex
CREATE INDEX "generated_documents_owner_id_owner_type_idx" ON "public"."generated_documents"("owner_id" ASC, "owner_type" ASC);

-- CreateIndex
CREATE INDEX "generated_documents_type_created_at_idx" ON "public"."generated_documents"("type" ASC, "created_at" ASC);

-- CreateIndex
CREATE INDEX "hashtags_tag_idx" ON "public"."hashtags"("tag" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "hashtags_tag_key" ON "public"."hashtags"("tag" ASC);

-- CreateIndex
CREATE INDEX "idempotency_records_expires_at_idx" ON "public"."idempotency_records"("expires_at" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_records_idempotency_key_key" ON "public"."idempotency_records"("idempotency_key" ASC);

-- CreateIndex
CREATE INDEX "idempotency_records_request_hash_created_at_idx" ON "public"."idempotency_records"("request_hash" ASC, "created_at" ASC);

-- CreateIndex
CREATE INDEX "likes_user_id_idx" ON "public"."likes"("user_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "uq_likes_post_user" ON "public"."likes"("post_id" ASC, "user_id" ASC);

-- CreateIndex
CREATE INDEX "idx_packages_deleted_at" ON "public"."packages"("deleted_at" ASC);

-- CreateIndex
CREATE INDEX "idx_packages_expires_at" ON "public"."packages"("expires_at" ASC);

-- CreateIndex
CREATE INDEX "packages_agency_id_idx" ON "public"."packages"("agency_id" ASC);

-- CreateIndex
CREATE INDEX "packages_slug_idx" ON "public"."packages"("slug" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "packages_slug_key" ON "public"."packages"("slug" ASC);

-- CreateIndex
CREATE INDEX "packages_status_idx" ON "public"."packages"("status" ASC);

-- CreateIndex
CREATE INDEX "payments_owner_user_id_idx" ON "public"."payments"("owner_user_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "payments_provider_ref_key" ON "public"."payments"("provider_ref" ASC);

-- CreateIndex
CREATE INDEX "payments_purpose_status_idx" ON "public"."payments"("purpose" ASC, "status" ASC);

-- CreateIndex
CREATE INDEX "payments_reference_type_reference_id_idx" ON "public"."payments"("reference_type" ASC, "reference_id" ASC);

-- CreateIndex
CREATE INDEX "post_hashtags_hashtag_id_idx" ON "public"."post_hashtags"("hashtag_id" ASC);

-- CreateIndex
CREATE INDEX "idx_posts_deleted_at" ON "public"."posts"("deleted_at" ASC);

-- CreateIndex
CREATE INDEX "posts_author_id_idx" ON "public"."posts"("author_id" ASC);

-- CreateIndex
CREATE INDEX "posts_created_at_idx" ON "public"."posts"("created_at" ASC);

-- CreateIndex
CREATE INDEX "posts_visibility_idx" ON "public"."posts"("visibility" ASC);

-- CreateIndex
CREATE INDEX "idx_reviews_deleted_at" ON "public"."reviews"("deleted_at" ASC);

-- CreateIndex
CREATE INDEX "reviews_target_type_target_id_idx" ON "public"."reviews"("target_type" ASC, "target_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "uq_reviews_author_target" ON "public"."reviews"("author_id" ASC, "target_type" ASC, "target_id" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "subscription_plans_code_key" ON "public"."subscription_plans"("code" ASC);

-- CreateIndex
CREATE INDEX "uploads_status_idx" ON "public"."uploads"("status" ASC);

-- CreateIndex
CREATE INDEX "uploads_type_idx" ON "public"."uploads"("type" ASC);

-- CreateIndex
CREATE INDEX "uploads_user_id_idx" ON "public"."uploads"("user_id" ASC);

-- CreateIndex
CREATE INDEX "idx_users_deleted_at" ON "public"."users"("deleted_at" ASC);

-- CreateIndex
CREATE INDEX "users_email_idx" ON "public"."users"("email" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "public"."users"("email" ASC);

-- CreateIndex
CREATE INDEX "users_role_idx" ON "public"."users"("role" ASC);

-- CreateIndex
CREATE INDEX "users_status_idx" ON "public"."users"("status" ASC);

-- CreateIndex
CREATE INDEX "users_username_idx" ON "public"."users"("username" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "public"."users"("username" ASC);

-- CreateIndex
CREATE INDEX "wallet_transactions_category_idx" ON "public"."wallet_transactions"("category" ASC);

-- CreateIndex
CREATE INDEX "wallet_transactions_reference_type_reference_id_idx" ON "public"."wallet_transactions"("reference_type" ASC, "reference_id" ASC);

-- CreateIndex
CREATE INDEX "wallet_transactions_wallet_id_created_at_idx" ON "public"."wallet_transactions"("wallet_id" ASC, "created_at" ASC);

-- CreateIndex
CREATE UNIQUE INDEX "uq_wallet_per_owner_currency" ON "public"."wallets"("owner_type" ASC, "owner_id" ASC, "currency" ASC);

-- CreateIndex
CREATE INDEX "wallets_owner_type_idx" ON "public"."wallets"("owner_type" ASC);

-- AddForeignKey
ALTER TABLE "public"."agencies" ADD CONSTRAINT "agencies_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."agency_documents" ADD CONSTRAINT "agency_documents_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."agency_subscriptions" ADD CONSTRAINT "agency_subscriptions_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."agency_subscriptions" ADD CONSTRAINT "agency_subscriptions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "public"."subscription_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."bookings" ADD CONSTRAINT "bookings_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "public"."packages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."bookings" ADD CONSTRAINT "bookings_traveler_id_fkey" FOREIGN KEY ("traveler_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comments" ADD CONSTRAINT "comments_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comments" ADD CONSTRAINT "comments_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."comments" ADD CONSTRAINT "comments_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."export_jobs" ADD CONSTRAINT "export_jobs_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "public"."generated_documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."export_jobs" ADD CONSTRAINT "export_jobs_requested_by_id_fkey" FOREIGN KEY ("requested_by_id") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."follows" ADD CONSTRAINT "follows_follower_id_fkey" FOREIGN KEY ("follower_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."follows" ADD CONSTRAINT "follows_following_id_fkey" FOREIGN KEY ("following_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."likes" ADD CONSTRAINT "likes_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."likes" ADD CONSTRAINT "likes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."packages" ADD CONSTRAINT "packages_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."post_hashtags" ADD CONSTRAINT "post_hashtags_hashtag_id_fkey" FOREIGN KEY ("hashtag_id") REFERENCES "public"."hashtags"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."post_hashtags" ADD CONSTRAINT "post_hashtags_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."posts" ADD CONSTRAINT "posts_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."reviews" ADD CONSTRAINT "reviews_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."uploads" ADD CONSTRAINT "uploads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."wallet_transactions" ADD CONSTRAINT "wallet_transactions_wallet_id_fkey" FOREIGN KEY ("wallet_id") REFERENCES "public"."wallets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

