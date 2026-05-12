# Analytics API

All endpoints require Bearer JWT authentication.

## Agency Analytics

### GET /analytics/agency/me
Agency owner — retrieve their own analytics summary.

**Role**: AGENCY

**Query params**:
| Param | Type | Default | Description |
|-------|------|---------|-------------|
| days  | int  | 30      | Lookback window (1–365) |

**Response**:
```json
{
  "agencyId": "uuid",
  "period": { "from": "ISO", "to": "ISO" },
  "earnings": {
    "total": 0,
    "bookingPayouts": 0,
    "subscriptionCharges": 0,
    "platformFees": 0,
    "currency": "INR"
  },
  "bookingTrends": [{ "date": "2025-01-01", "count": 3, "revenue": 15000 }],
  "topPackages": [
    { "packageId": "uuid", "title": "...", "totalBookings": 5, "totalRevenue": 25000, "avgRating": 4.5, "reviewCount": 3 }
  ],
  "totalPackages": 6,
  "publishedPackages": 4
}
```

### GET /analytics/agency/:id
Admin — retrieve analytics for any agency.

**Role**: ADMIN, SUPER_ADMIN

## Platform Analytics

### GET /analytics/platform
**Role**: ADMIN, SUPER_ADMIN

**Response** includes `totalRevenue`, `platformFees`, `totalBookings`, `activeAgencies`, `totalTravelers`, `bookingTrends`, `topAgencies`.

## Snapshots

### GET /analytics/snapshots/:dimension
Historical snapshots. `dimension` = `agency` | `platform`.

**Query params**: `entityId`, `period` (default: `monthly`), `limit` (default: 12).
