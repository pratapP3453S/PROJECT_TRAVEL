import { InvoiceData, InvoiceResult } from './invoice.interface';

/**
 * IInvoiceRenderer — OCP extension contract for PDF generation.
 *
 * Swap the backend (HTML → Puppeteer → WeasyPrint) by implementing this
 * interface and adding one entry to the InvoiceModule registry.
 */
export interface IInvoiceRenderer {
  render(data: InvoiceData): Promise<InvoiceResult>;
}
