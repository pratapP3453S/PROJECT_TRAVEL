/**
 * DI token for the active export formatter (bound by ExportModule.forRoot).
 */
export const EXPORT_FORMATTER = Symbol('EXPORT_FORMATTER');

/**
 * Supported export formatter modes — driven by EXPORT_FORMATTER_MODE env var.
 */
export type ExportFormatterMode = 'csv' | 'excel';
