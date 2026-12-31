import type {
  ClientType,
  LeaseStatus,
  PropertyStatus,
  UnitStatus,
} from '@real-estate/shared';

export const PROPERTY_STATUS_TIPS: Record<PropertyStatus, string> = {
  published: 'Published: This property is live and visible to visitors on your public website.',
  draft: 'Draft: Saved in your workspace only. Visitors cannot see this listing yet.',
  leased: 'Leased: Currently rented out and hidden from new public inquiries.',
  sold: 'Sold: Completed sale and hidden from active public search.',
  archived: 'Archived: Hidden safely without deleting past leases, invoices, or payment records.',
};

export const CLIENT_ROLE_TIPS: Record<ClientType, string> = {
  tenant: 'Tenant: Currently renting a property or unit in your portfolio.',
  buyer: 'Buyer: Interested in or purchasing a property.',
  prospect: 'Prospect: Qualified contact actively considering a viewing or lease.',
  lead: 'Lead: New contact or inquiry who has not yet been assigned or qualified.',
};

export const LEASE_STATUS_TIPS: Record<LeaseStatus, string> = {
  active: 'Active Lease: Ongoing agreement. Marks the assigned unit as occupied.',
  pending_signature:
    'Pending Signature: Agreement drafted and awaiting in-app signature inside Document Studio.',
  draft: 'Draft Lease: Saved agreement not yet active. Reserves the unit without finalizing move-in.',
  expired: 'Expired Lease: Agreement has reached its end date.',
  terminated: 'Terminated Lease: Agreement ended early before its scheduled end date.',
};

export const UNIT_STATUS_TIPS: Record<UnitStatus, string> = {
  vacant: 'Vacant: Ready and available for a new tenant or lease.',
  occupied: 'Occupied: Currently rented to an active tenant.',
  maintenance: 'Maintenance: Temporarily unavailable while repairs or upgrades are underway.',
  reserved: 'Reserved: Held for an incoming tenant with a draft or upcoming lease.',
};
