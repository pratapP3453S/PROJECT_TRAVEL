import { InjectQueue } from '@nestjs/bull';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bull';
import { QUEUE_NAMES, JOB_NAMES } from '../../common/constants/app.constants';

@Injectable()
export class ExportQueue {
  constructor(@InjectQueue(QUEUE_NAMES.EXPORT) private readonly queue: Queue) {}

  async addCsvJob(exportJobId: string) {
    return this.queue.add(JOB_NAMES.EXPORT_CSV, { exportJobId });
  }

  async addExcelJob(exportJobId: string) {
    return this.queue.add(JOB_NAMES.EXPORT_EXCEL, { exportJobId });
  }
}
