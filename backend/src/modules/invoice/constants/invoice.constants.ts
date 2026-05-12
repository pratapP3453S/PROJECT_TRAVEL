/**
 * DI token for the active invoice renderer (bound by InvoiceModule.forRoot).
 */
export const INVOICE_RENDERER = Symbol('INVOICE_RENDERER');

/**
 * Supported renderer modes — driven by INVOICE_RENDERER_MODE env var.
 * "html"       = inline HTML string (no browser dependency, smallest output)
 * "puppeteer"  = headless Chromium PDF via Puppeteer (high-fidelity, requires binary)
 */
export type InvoiceRendererMode = 'html' | 'puppeteer';
