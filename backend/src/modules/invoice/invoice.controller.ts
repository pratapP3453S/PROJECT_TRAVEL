import { Controller, Get, Param, ParseUUIDPipe, Post, Res } from '@nestjs/common';
import { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../../common/interfaces/request.interface';
import { InvoiceService } from './invoice.service';

/**
 * InvoiceController
 *
 * POST /invoices/bookings/:id        — queue invoice generation
 * GET  /invoices/bookings/:id/download — stream invoice file
 */
@Controller('invoices')
export class InvoiceController {
  constructor(private readonly invoiceService: InvoiceService) {}

  @Post('bookings/:id')
  requestInvoice(
    @Param('id', ParseUUIDPipe) bookingId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.invoiceService.requestInvoice(bookingId, user.id);
  }

  @Get('bookings/:id/download')
  async downloadInvoice(
    @Param('id', ParseUUIDPipe) bookingId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
  ) {
    const { buffer, filename, mimeType } = await this.invoiceService.getInvoiceBuffer(
      bookingId,
      user.id,
    );
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);
    res.end(buffer);
  }
}
