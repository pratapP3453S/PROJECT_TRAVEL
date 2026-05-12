import { Processor, Process } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { QUEUE_NAMES, JOB_NAMES } from '../../common/constants/app.constants';
import { InvoiceService } from '../../modules/invoice/invoice.service';

@Processor(QUEUE_NAMES.INVOICE)
export class InvoiceProcessor {
  private readonly logger = new Logger(InvoiceProcessor.name);

  constructor(private readonly invoiceService: InvoiceService) {}

  @Process(JOB_NAMES.GENERATE_INVOICE)
  async handleGenerateInvoice(job: Job<{ bookingId: string; requesterId: string }>) {
    this.logger.log(`Generating invoice for booking ${job.data.bookingId}`);
    await this.invoiceService.generateAndStore(job.data.bookingId, job.data.requesterId);
  }
}
