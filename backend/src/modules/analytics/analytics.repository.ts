import { Injectable } from '@nestjs/common';
import { AnalyticsSnapshot, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma/prisma.service';
import { AnalyticsSnapshotPayload } from './interfaces/analytics.interface';

@Injectable()
export class AnalyticsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async upsertSnapshot(params: {
    dimension: string;
    entityId: string | null;
    period: string;
    snapshotAt: Date;
    payload: AnalyticsSnapshotPayload;
  }): Promise<AnalyticsSnapshot> {
    const { dimension, entityId, period, snapshotAt, payload } = params;
    return this.prisma.analyticsSnapshot.upsert({
      where: {
        dimension_entityId_period_snapshotAt: {
          dimension,
          entityId: entityId ?? '',
          period,
          snapshotAt,
        },
      },
      update: { payload: payload as Prisma.InputJsonValue },
      create: {
        dimension,
        entityId,
        period,
        snapshotAt,
        payload: payload as Prisma.InputJsonValue,
      },
    });
  }

  async findLatest(params: {
    dimension: string;
    entityId?: string | null;
    period: string;
    limit?: number;
  }): Promise<AnalyticsSnapshot[]> {
    return this.prisma.analyticsSnapshot.findMany({
      where: {
        dimension: params.dimension,
        entityId: params.entityId ?? undefined,
        period: params.period,
      },
      orderBy: { snapshotAt: 'desc' },
      take: params.limit ?? 30,
    });
  }
}
