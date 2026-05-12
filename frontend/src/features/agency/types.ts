export type AgencyStatus = 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED' | 'SUSPENDED';

export type AgencyDocumentType =
  | 'PAN'
  | 'AADHAAR'
  | 'GST'
  | 'BUSINESS_REGISTRATION'
  | 'TOURISM_LICENSE'
  | 'BANK_PROOF';

export type AgencyDocumentStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export interface AgencyDocument {
  id: string;
  agencyId: string;
  type: AgencyDocumentType;
  fileUrl: string;
  status: AgencyDocumentStatus;
  reviewerNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Documents that must be APPROVED for an agency to auto-promote to VERIFIED. */
export const REQUIRED_DOCUMENT_TYPES: AgencyDocumentType[] = [
  'PAN',
  'BUSINESS_REGISTRATION',
  'BANK_PROOF',
];

export const DOCUMENT_TYPE_LABELS: Record<AgencyDocumentType, string> = {
  PAN: 'PAN card',
  AADHAAR: 'Aadhaar',
  GST: 'GST registration',
  BUSINESS_REGISTRATION: 'Business registration',
  TOURISM_LICENSE: 'Tourism licence',
  BANK_PROOF: 'Bank proof / cancelled cheque',
};

export interface Agency {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  coverImage: string | null;
  website: string | null;
  contactEmail: string;
  contactPhone: string;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  status: AgencyStatus;
  ratingAverage: number;
  ratingCount: number;
  createdAt: string;
}

export interface CreateAgencyBody {
  name: string;
  slug: string;
  description?: string;
  logo?: string;
  coverImage?: string;
  website?: string;
  contactEmail: string;
  contactPhone: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
}
