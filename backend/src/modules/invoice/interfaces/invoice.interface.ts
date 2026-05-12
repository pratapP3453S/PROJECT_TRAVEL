export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
  currency: string;
}

export interface InvoiceData {
  invoiceNumber: string;
  issuedAt: Date;
  dueDate?: Date;
  // Billed to
  customerName: string;
  customerEmail: string;
  // Issued by
  agencyName: string;
  agencyAddress?: string;
  // Booking details
  bookingId: string;
  bookingReference: string;
  packageTitle: string;
  travelDate?: Date;
  groupSize: number;
  lineItems: InvoiceLineItem[];
  subtotal: number;
  tax?: number;
  total: number;
  currency: string;
  notes?: string;
}

export interface InvoiceResult {
  buffer: Buffer;
  mimeType: string;
  filename: string;
}
