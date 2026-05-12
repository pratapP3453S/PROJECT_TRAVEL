# Invoice API

All endpoints require Bearer JWT authentication.

## Endpoints

### POST /invoices/bookings/:id
Queue invoice generation for a booking. Returns a `jobId` immediately; generation happens asynchronously via the `invoice-queue`.

**Roles**: Authenticated (traveler must own the booking)

**Response**:
```json
{ "jobId": "123" }
```

### GET /invoices/bookings/:id/download
Stream the generated invoice file (PDF or HTML depending on `INVOICE_RENDERER_MODE`).

**Response**: Binary file stream with `Content-Disposition: attachment` header.

Returns 404 if the invoice hasn't been generated yet (poll or retry after a moment).

## Renderer modes

| Mode       | Env                               | Output        | Dependency   |
|------------|-----------------------------------|---------------|--------------|
| `html`     | `INVOICE_RENDERER_MODE=html`      | `.html` file  | None         |
| `puppeteer`| `INVOICE_RENDERER_MODE=puppeteer` | `.pdf` file   | `pnpm add puppeteer` |

Default: `html` (zero-dependency, suitable for CI/serverless).

## Adding a new renderer

1. Create `src/modules/invoice/strategies/<name>-invoice.renderer.ts` implementing `IInvoiceRenderer`.
2. Add one entry to `RENDERER_REGISTRY` in `invoice.module.ts`.
3. Set `INVOICE_RENDERER_MODE=<name>` in env.
