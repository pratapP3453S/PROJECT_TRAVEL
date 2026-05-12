import {
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { QUEUE_NAMES, JOB_NAMES } from '../../common/constants/app.constants';
import { PrismaService } from '../../database/prisma/prisma.service';
import { INVOICE_RENDERER } from './constants/invoice.constants';
import { IInvoiceRenderer } from './interfaces/invoice-renderer.interface';
import { InvoiceData } from './interfaces/invoice.interface';
import { join, basename } from 'path';
import { mkdir, writeFile, readFile } from 'fs/promises';

@Injectable()
export class InvoiceService {
  private readonly logger = new Logger(InvoiceService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(INVOICE_RENDERER) private readonly renderer: IInvoiceRenderer,
    @InjectQueue(QUEUE_NAMES.INVOICE) private readonly invoiceQueue: Queue,
  ) {}

  async requestInvoice(bookingId: string, requesterId: string): Promise<{ jobId: string }> {
    const job = await this.invoiceQueue.add(
      JOB_NAMES.GENERATE_INVOICE,
      { bookingId, requesterId },
      { attempts: 3, backoff: { type: 'exponential', delay: 2000 } },
    );
    return { jobId: String(job.id) };
  }

  /** Called by the InvoiceProcessor inside the worker. */
  async generateAndStore(bookingId: string, requesterId: string): Promise<string> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        package: { include: { agency: true } },
        traveler: true,
      },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.travelerId !== requesterId) throw new ForbiddenException();

    const totalNum = Number(booking.totalAmount);
    const invoiceData: InvoiceData = {
      invoiceNumber: `INV-${booking.reference}`,
      issuedAt: new Date(),
      customerName: `${booking.traveler.firstName} ${booking.traveler.lastName}`,
      customerEmail: booking.traveler.email,
      agencyName: booking.package.agency?.name ?? 'TripKar Agency',
      agencyAddress: (booking.package.agency as any)?.address ?? undefined,
      bookingId: booking.id,
      bookingReference: booking.reference,
      packageTitle: booking.package.title,
      travelDate: booking.travelDate,
      groupSize: booking.groupSize,
      lineItems: [
        {
          description: `${booking.package.title} × ${booking.groupSize} traveller(s)`,
          quantity: booking.groupSize,
          unitPrice: totalNum / booking.groupSize,
          total: totalNum,
          currency: booking.currency,
        },
      ],
      subtotal: totalNum,
      total: totalNum,
      currency: booking.currency,
    };

    const result = await this.renderer.render(invoiceData);

    const uploadsDir = join(process.cwd(), 'uploads', 'invoices');
    await mkdir(uploadsDir, { recursive: true });
    const filepath = join(uploadsDir, result.filename);
    await writeFile(filepath, result.buffer);

    await this.prisma.generatedDocument.create({
      data: {
        type: 'BOOKING_INVOICE',
        format: result.mimeType.includes('pdf') ? 'PDF' : 'PDF', // always PDF for invoices
        ownerId: requesterId,
        ownerType: 'user',
        label: `Invoice ${invoiceData.invoiceNumber}`,
        storageKey: `invoices/${result.filename}`,
        sizeBytes: result.buffer.length,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
    });

    this.logger.log(`Invoice generated: ${result.filename}`);
    return result.filename;
  }

  /** Stream the invoice file from local storage. */
  async getInvoiceBuffer(bookingId: string, requesterId: string) {
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking || booking.travelerId !== requesterId) throw new ForbiddenException();

    const doc = await this.prisma.generatedDocument.findFirst({
      where: { type: 'BOOKING_INVOICE', storageKey: { contains: booking.reference } },
      orderBy: { createdAt: 'desc' },
    });
    if (!doc) throw new NotFoundException('Invoice not yet generated');

    const filepath = join(process.cwd(), 'uploads', doc.storageKey);
    const buffer = await readFile(filepath);
    return { buffer, filename: basename(doc.storageKey), mimeType: doc.format === 'PDF' ? 'application/pdf' : 'text/html' };
  }
}
