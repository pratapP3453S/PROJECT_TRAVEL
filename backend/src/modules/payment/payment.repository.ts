import { Injectable } from '@nestjs/common';
import { Payment, PaymentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';
import { BaseRepository } from '../../database/repositories/base.repository';

/**
 * PaymentRepository — data access for payments.
 *
 * Payments are append-only at the row level: status moves forward, gateway
 * payload accumulates, but rows are NEVER deleted. The repository only
 * exposes the small set of queries that consumers need.
 */
@Injectable()
export class PaymentRepository extends BaseRepository<Payment> {
  protected readonly modelName = 'payment';

  constructor(prisma: PrismaService) {
    super(prisma);
  }

  async findByProviderRef(providerRef: string): Promise<Payment | null> {
    return this.prisma.payment.findUnique({ where: { providerRef } });
  }

  async findForReference(referenceType: string, referenceId: string): Promise<Payment[]> {
    return this.prisma.payment.findMany({
      where: { referenceType, referenceId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async transitionStatus(
    id: string,
    nextStatus: PaymentStatus,
    extra: Partial<
      Pick<Payment, 'gatewayPayload' | 'failureReason' | 'method' | 'webhookSignature'>
    > = {},
  ): Promise<Payment> {
    return this.prisma.payment.update({
      where: { id },
      data: {
        status: nextStatus,
        completedAt: nextStatus === 'SUCCEEDED' ? new Date() : undefined,
        ...extra,
        gatewayPayload: extra.gatewayPayload as Prisma.InputJsonValue | undefined,
      },
    });
  }
}
