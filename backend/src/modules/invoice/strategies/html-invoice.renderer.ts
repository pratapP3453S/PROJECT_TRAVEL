import { Injectable } from '@nestjs/common';
import { IInvoiceRenderer } from '../interfaces/invoice-renderer.interface';
import { InvoiceData, InvoiceResult } from '../interfaces/invoice.interface';
import { renderBookingInvoiceHtml } from '../templates/booking-invoice.template';

/**
 * HtmlInvoiceRenderer — produces an HTML file (no native binary required).
 * Use as the default when Puppeteer is not available (CI, serverless, ARM).
 * Swap to PuppeteerInvoiceRenderer for production PDF output.
 */
@Injectable()
export class HtmlInvoiceRenderer implements IInvoiceRenderer {
  async render(data: InvoiceData): Promise<InvoiceResult> {
    const html = renderBookingInvoiceHtml(data);
    return {
      buffer: Buffer.from(html, 'utf-8'),
      mimeType: 'text/html',
      filename: `invoice-${data.bookingReference}.html`,
    };
  }
}
