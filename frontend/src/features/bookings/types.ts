export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'REFUNDED';

export interface Booking {
  id: string;
  packageId: string;
  travelerId: string;
  reference: string;
  status: BookingStatus;
  travelDate: string;
  groupSize: number;
  totalAmount: string;
  currency: string;
  customizations?: Record<string, unknown> | null;
  notes?: string | null;
  createdAt: string;
  package?: { id: string; title: string; slug: string; images: string[] };
  traveler?: { id: string; firstName: string; lastName: string; avatar: string | null };
}

export interface CreateBookingBody {
  packageId: string;
  travelDate: string;
  groupSize: number;
  customizations?: Record<string, unknown>;
  notes?: string;
}
