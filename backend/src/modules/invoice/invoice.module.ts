import { DynamicModule, Module, Provider, Type } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { QUEUE_NAMES } from '../../common/constants/app.constants';
import { INVOICE_RENDERER, InvoiceRendererMode } from './constants/invoice.constants';
import { IInvoiceRenderer } from './interfaces/invoice-renderer.interface';
import { HtmlInvoiceRenderer } from './strategies/html-invoice.renderer';
import { PuppeteerInvoiceRenderer } from './strategies/puppeteer-invoice.renderer';
import { InvoiceController } from './invoice.controller';
import { InvoiceService } from './invoice.service';

/**
 * Invoice renderer registry — OCP extension point.
 *
 * Adding a new renderer (WeasyPrint, PDFReactor):
 *   1. Implement IInvoiceRenderer in ./strategies/<name>-invoice.renderer.ts
 *   2. Add one entry to RENDERER_REGISTRY below.
 *
 * InvoiceService and InvoiceController stay untouched.
 */
type RendererClass = Type<IInvoiceRenderer>;

const RENDERER_REGISTRY: Record<InvoiceRendererMode, RendererClass> = {
  html: HtmlInvoiceRenderer,
  puppeteer: PuppeteerInvoiceRenderer,
};

@Module({})
export class InvoiceModule {
  static forRoot(): DynamicModule {
    const mode = (process.env.INVOICE_RENDERER_MODE || 'html') as InvoiceRendererMode;
    const RendererClass = RENDERER_REGISTRY[mode];
    if (!RendererClass) {
      throw new Error(
        `InvoiceModule: no renderer for INVOICE_RENDERER_MODE="${mode}". ` +
          `Supported: ${Object.keys(RENDERER_REGISTRY).join(', ')}.`,
      );
    }

    const providers: Provider[] = [
      InvoiceService,
      RendererClass,
      { provide: INVOICE_RENDERER, useExisting: RendererClass },
    ];

    return {
      module: InvoiceModule,
      imports: [BullModule.registerQueue({ name: QUEUE_NAMES.INVOICE })],
      controllers: [InvoiceController],
      providers,
      exports: [InvoiceService],
    };
  }

  static register(): DynamicModule {
    return InvoiceModule.forRoot();
  }
}
