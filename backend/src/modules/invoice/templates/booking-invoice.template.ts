import { InvoiceData } from '../interfaces/invoice.interface';

function fmt(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(amount);
}

function fmtDate(d: Date | undefined): string {
  if (!d) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Returns a self-contained HTML string suitable for Puppeteer or serving directly. */
export function renderBookingInvoiceHtml(data: InvoiceData): string {
  const rows = data.lineItems
    .map(
      (item) => `
    <tr>
      <td>${item.description}</td>
      <td style="text-align:center">${item.quantity}</td>
      <td style="text-align:right">${fmt(item.unitPrice, item.currency)}</td>
      <td style="text-align:right">${fmt(item.total, item.currency)}</td>
    </tr>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:'Segoe UI',Arial,sans-serif;color:#1e293b;background:#fff;padding:40px}
  .header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:40px}
  .brand{font-size:28px;font-weight:700;color:#4f46e5}
  .invoice-meta{text-align:right;font-size:13px;color:#64748b}
  .invoice-meta .num{font-size:18px;font-weight:700;color:#1e293b}
  .parties{display:grid;grid-template-columns:1fr 1fr;gap:32px;margin-bottom:32px}
  .party h4{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#94a3b8;margin-bottom:6px}
  .party p{font-size:14px;line-height:1.6}
  table{width:100%;border-collapse:collapse;margin-bottom:24px}
  thead{background:#4f46e5;color:#fff}
  thead th{padding:10px 12px;text-align:left;font-size:12px;font-weight:600}
  thead th:nth-child(2){text-align:center}
  thead th:nth-child(3),thead th:nth-child(4){text-align:right}
  tbody tr:nth-child(even){background:#f8fafc}
  tbody td{padding:9px 12px;font-size:13px;border-bottom:1px solid #e2e8f0}
  .totals{display:flex;justify-content:flex-end}
  .totals-table{width:280px;font-size:14px}
  .totals-table td{padding:5px 0}
  .totals-table .grand td{font-weight:700;font-size:16px;border-top:2px solid #1e293b;padding-top:8px}
  .notes{margin-top:32px;font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:16px}
  .footer{margin-top:40px;text-align:center;font-size:11px;color:#94a3b8}
</style>
</head>
<body>
<div class="header">
  <div>
    <div class="brand">TripKar</div>
    <div style="font-size:13px;color:#64748b;margin-top:4px">${data.agencyName}</div>
    ${data.agencyAddress ? `<div style="font-size:12px;color:#94a3b8">${data.agencyAddress}</div>` : ''}
  </div>
  <div class="invoice-meta">
    <div class="num">INVOICE</div>
    <div>#${data.invoiceNumber}</div>
    <div>Issued: ${fmtDate(data.issuedAt)}</div>
    ${data.dueDate ? `<div>Due: ${fmtDate(data.dueDate)}</div>` : ''}
  </div>
</div>

<div class="parties">
  <div class="party">
    <h4>Billed To</h4>
    <p><strong>${data.customerName}</strong></p>
    <p>${data.customerEmail}</p>
  </div>
  <div class="party">
    <h4>Booking Details</h4>
    <p><strong>${data.packageTitle}</strong></p>
    <p>Ref: ${data.bookingReference}</p>
    <p>Travel date: ${fmtDate(data.travelDate)}</p>
    <p>Group size: ${data.groupSize}</p>
  </div>
</div>

<table>
  <thead>
    <tr>
      <th>Description</th>
      <th>Qty</th>
      <th>Unit Price</th>
      <th>Total</th>
    </tr>
  </thead>
  <tbody>${rows}</tbody>
</table>

<div class="totals">
  <table class="totals-table">
    <tbody>
      <tr><td>Subtotal</td><td style="text-align:right">${fmt(data.subtotal, data.currency)}</td></tr>
      ${data.tax != null ? `<tr><td>Tax (18% GST)</td><td style="text-align:right">${fmt(data.tax, data.currency)}</td></tr>` : ''}
      <tr class="grand"><td>Total</td><td style="text-align:right">${fmt(data.total, data.currency)}</td></tr>
    </tbody>
  </table>
</div>

${data.notes ? `<div class="notes"><strong>Notes:</strong> ${data.notes}</div>` : ''}
<div class="footer">Thank you for booking with TripKar · support@tripkar.in</div>
</body>
</html>`;
}
