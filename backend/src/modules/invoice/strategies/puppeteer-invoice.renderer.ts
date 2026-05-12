import { Injectable, Logger } from '@nestjs/common';
import { IInvoiceRenderer } from '../interfaces/invoice-renderer.interface';
import { InvoiceData, InvoiceResult } from '../interfaces/invoice.interface';
import { renderBookingInvoiceHtml } from '../templates/booking-invoice.template';

/**
 * PuppeteerInvoiceRenderer — uses headless Chromium to print HTML → PDF.
 * Requires the `puppeteer` package and a Chromium binary on the host.
 *
 * Install:  pnpm add puppeteer
 * Set env:  INVOICE_RENDERER_MODE=puppeteer
 *
 * In Dockerised environments use `puppeteer-core` + `chromium` instead
 * to avoid the bundled Chromium download weight.
 */
@Injectable()
export class PuppeteerInvoiceRenderer implements IInvoiceRenderer {
  private readonly logger = new Logger(PuppeteerInvoiceRenderer.name);

  async render(data: InvoiceData): Promise<InvoiceResult> {
    let puppeteer: typeof import('puppeteer');
    try {
      puppeteer = await import('puppeteer');
    } catch {
      throw new Error(
        'PuppeteerInvoiceRenderer: puppeteer is not installed. ' +
          'Run `pnpm add puppeteer` or switch INVOICE_RENDERER_MODE=html.',
      );
    }

    const html = renderBookingInvoiceHtml(data);
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });

    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'networkidle0' });
      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' },
      });
      this.logger.log(`PDF generated for booking ${data.bookingReference} (${pdfBuffer.length} bytes)`);
      return {
        buffer: Buffer.from(pdfBuffer),
        mimeType: 'application/pdf',
        filename: `invoice-${data.bookingReference}.pdf`,
      };
    } finally {
      await browser.close();
    }
  }
}
