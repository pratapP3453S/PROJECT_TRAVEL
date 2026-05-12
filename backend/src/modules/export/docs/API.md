# Export API

All endpoints require Bearer JWT authentication. Default export formatter is CSV; set `EXPORT_FORMATTER_MODE=excel` for xlsx.

## Endpoints

### POST /exports
Queue an async export job.

**Roles**: AGENCY, ADMIN, SUPER_ADMIN

**Body**:
```json
{
  "type": "PACKAGE_EXPORT",
  "format": "CSV",
  "filters": { "agencyId": "uuid" }
}
```

Supported `type` values: `PACKAGE_EXPORT`, `ANALYTICS_EXPORT`, `BOOKING_INVOICE`, `AGENCY_REPORT`, `PLATFORM_REPORT`

Supported `format` values: `CSV`, `EXCEL`, `PDF`

**Response**:
```json
{ "id": "uuid", "status": "QUEUED", "type": "PACKAGE_EXPORT", "format": "CSV", ... }
```

### GET /exports/me
List the caller's export jobs (latest 20).

### GET /exports/:id
Get one export job by ID (must be owner).

## Adding a new export format

1. Create `src/modules/export/strategies/<name>-export.formatter.ts` implementing `IExportFormatter`.
2. Add one entry to `FORMATTER_REGISTRY` in `export.module.ts`.
3. Set `EXPORT_FORMATTER_MODE=<name>` in env.

No other file changes needed.
