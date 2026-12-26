-- ============================================================================
-- supabase/seed.sql
-- Idempotent demo dataset for Vanguard Realty Group
-- Images stored in Supabase Storage public bucket `property-images`
-- ============================================================================

INSERT INTO public.organizations (
  id, name, slug, logo_url, contact_email, contact_phone, address, currency, settings
) VALUES (
  '11111111-1111-1111-1111-111111111111',
  'Vanguard Realty Group',
  'vanguard-realty',
  NULL,
  'hello@vanguardrealty.ph',
  '+63 917 555 0142',
  '42 Vinzons Avenue, Daet, Camarines Norte',
  'PHP',
  '{
    "billing": {
      "invoice_prefix": "INV",
      "late_fee_percent": 2,
      "tax_rate_percent": 0,
      "payment_terms_days": 14
    },
    "public_site": {
      "tagline": "Curated residential and commercial properties.",
      "hero_title": "Find Your Next Space with Vanguard Realty",
      "show_agent_contact": true,
      "allow_public_inquiries": true
    }
  }'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  contact_email = EXCLUDED.contact_email,
  contact_phone = EXCLUDED.contact_phone,
  address = EXCLUDED.address,
  currency = EXCLUDED.currency,
  settings = EXCLUDED.settings;

-- ----------------------------------------------------------------------------
-- Properties (with uploaded `property-images` public bucket URLs)
-- ----------------------------------------------------------------------------
INSERT INTO public.properties (
  id, organization_id, title, slug, description, property_type, status,
  address_line1, city, state, postal_code, country, price, listing_type,
  bedrooms, bathrooms, area_sqft, amenities, cover_image_url, gallery_urls
) VALUES
  (
    '22222222-2222-2222-2222-222222222201',
    '11111111-1111-1111-1111-111111111111',
    'Solstice Residences Tower A',
    'solstice-residences-tower-a',
    'Modern mid-rise residential building with retail ground floor, 24/7 security, and backup power.',
    'residential',
    'published',
    '42 Vinzons Avenue',
    'Daet',
    'Camarines Norte',
    '4600',
    'PH',
    18000,
    'rent',
    2,
    1,
    560,
    '["24/7 Security", "Elevator", "Parking", "Backup Generator"]'::jsonb,
    'https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222201/cover-living.jpg',
    '[
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222201/gallery-kitchen.jpg",
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222201/gallery-suite.jpg",
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222201/gallery-bath.jpg",
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222201/gallery-dining.jpg"
    ]'::jsonb
  ),
  (
    '22222222-2222-2222-2222-222222222202',
    '11111111-1111-1111-1111-111111111111',
    'Breezeview Modern Bungalow',
    'breezeview-modern-bungalow',
    'Single-detached 3-bedroom home with landscaped garden, lap pool, carport, and solar-ready roof.',
    'residential',
    'published',
    'Block 7 Lot 12 Maharlika Subdivision',
    'Labo',
    'Camarines Norte',
    '4604',
    'PH',
    4850000,
    'sale',
    3,
    2,
    1378,
    '["Swimming Pool", "Carport", "Garden", "Gated Community", "Solar Ready"]'::jsonb,
    'https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222202/cover-exterior.jpg',
    '[
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222202/gallery-pool-patio.jpg",
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222202/gallery-glass-pavilion.jpg",
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222202/gallery-living.jpg",
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222202/gallery-bath.jpg"
    ]'::jsonb
  ),
  (
    '22222222-2222-2222-2222-222222222203',
    '11111111-1111-1111-1111-111111111111',
    'Central Plaza Corner Lot',
    'central-plaza-corner-lot',
    'Prime commercial corner lot ideal for boutique office, clubhouse, or lifestyle plaza development.',
    'commercial',
    'draft',
    'Corner J. Lukban & F. Pimentel St.',
    'Daet',
    'Camarines Norte',
    '4600',
    'PH',
    9200000,
    'sale',
    NULL,
    NULL,
    3660,
    '["Corner Lot", "High Foot Traffic", "Main Road Access"]'::jsonb,
    'https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222203/cover-plaza-aerial.webp',
    '[
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222203/gallery-lagoon-aerial.webp",
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222203/gallery-courts-aerial.webp",
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222203/gallery-corner-lounge.webp"
    ]'::jsonb
  ),
  (
    '22222222-2222-2222-2222-222222222204',
    '11111111-1111-1111-1111-111111111111',
    'Palm Cove Resort Villa',
    'palm-cove-resort-villa',
    'Coastal sanctuary with private tiled lap pool, timber sun deck, landscaped palms, and airy dining veranda.',
    'residential',
    'published',
    '18 Bagasbas Coastal Road',
    'Daet',
    'Camarines Norte',
    '4600',
    'PH',
    7600000,
    'sale',
    4,
    3,
    2450,
    '["Private Lap Pool", "Coastal View", "Sun Deck", "Guest Pavilion"]'::jsonb,
    'https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222204/cover-villa-pool.jpg',
    '[
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222204/gallery-veranda.jpg",
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222204/gallery-stone-deck.jpg",
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222204/gallery-dining.jpg",
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222204/gallery-bath.jpg"
    ]'::jsonb
  ),
  (
    '22222222-2222-2222-2222-222222222205',
    '11111111-1111-1111-1111-111111111111',
    'Fairway Ridge Mixed-Use Estate',
    'fairway-ridge-mixed-use-estate',
    'Master-planned ridge community featuring executive residences, private clubhouse, courts, and golf fairway views.',
    'mixed_use',
    'published',
    'Lot 8 Fairway Ridge Drive',
    'Tagaytay',
    'Cavite',
    '4120',
    'PH',
    65000,
    'rent',
    3,
    2.5,
    1920,
    '["Clubhouse", "Tennis Courts", "Golf View", "Gated Security"]'::jsonb,
    'https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222205/cover-estate-aerial.webp',
    '[
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222205/gallery-backyard-pool.webp",
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222205/gallery-fairway-row.webp",
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222205/gallery-loft-living.jpg"
    ]'::jsonb
  ),
  (
    '22222222-2222-2222-2222-222222222206',
    '11111111-1111-1111-1111-111111111111',
    'Vinzons Minimalist Atelier',
    'vinzons-minimalist-atelier',
    'Sunlit architectural residence with clean white geometric facade, minimalist kitchen, and private garden courtyard.',
    'residential',
    'published',
    '105 Magang Parkway',
    'Daet',
    'Camarines Norte',
    '4600',
    'PH',
    32000,
    'rent',
    2,
    2,
    1180,
    '["Private Courtyard", "Fiber Ready", "Smart Lock", "Covered Parking"]'::jsonb,
    'https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222206/cover-minimalist-facade.jpg',
    '[
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222206/gallery-studio-living.jpg",
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222206/gallery-bedroom.jpg",
      "https://fccsercnarbjmcxrbusy.supabase.co/storage/v1/object/public/property-images/11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222206/gallery-bath.jpg"
    ]'::jsonb
  )
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  status = EXCLUDED.status,
  amenities = EXCLUDED.amenities,
  cover_image_url = EXCLUDED.cover_image_url,
  gallery_urls = EXCLUDED.gallery_urls;

-- ----------------------------------------------------------------------------
-- Units, CRM Clients, Leases, Invoices & Maintenance Tickets
-- ----------------------------------------------------------------------------
INSERT INTO public.units (
  id, organization_id, property_id, unit_number, floor, bedrooms, bathrooms, area_sqft, monthly_rent, status
) VALUES
  ('33333333-3333-3333-3333-333333333301', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', '101', 1, 1, 1, 516, 16500, 'occupied'),
  ('33333333-3333-3333-3333-333333333302', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', '102', 1, 2, 1, 580, 18000, 'vacant'),
  ('33333333-3333-3333-3333-333333333303', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', '201', 2, 2, 1, 610, 19500, 'reserved')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.clients (
  id, organization_id, full_name, email, phone, client_type, notes
) VALUES
  ('44444444-4444-4444-4444-444444444401', '11111111-1111-1111-1111-111111111111', 'Elena Reyes', 'elena.reyes@example.com', '+63 917 222 0101', 'tenant', 'Long-term tenant in Unit 101.'),
  ('44444444-4444-4444-4444-444444444402', '11111111-1111-1111-1111-111111111111', 'Marco Santos', 'marco.santos@example.com', '+63 918 333 0144', 'buyer', 'Interested in Breezeview Modern Bungalow. Pre-approved for bank financing.'),
  ('44444444-4444-4444-4444-444444444403', '11111111-1111-1111-1111-111111111111', 'Camille Navarro', 'camille.n@example.com', '+63 919 444 0177', 'lead', 'Inquired about 2BR units for Q1 move-in.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.leases (
  id, organization_id, property_id, unit_id, client_id, start_date, end_date, monthly_rent, security_deposit, status
) VALUES
  ('55555555-5555-5555-5555-555555555501', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', '33333333-3333-3333-3333-333333333301', '44444444-4444-4444-4444-444444444401', '2026-06-01', '2027-05-31', 16500, 33000, 'active'),
  ('55555555-5555-5555-5555-555555555502', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', '33333333-3333-3333-3333-333333333303', '44444444-4444-4444-4444-444444444402', '2027-01-15', '2028-01-14', 19500, 39000, 'draft')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.invoices (
  id, organization_id, lease_id, invoice_number, description, amount, currency, due_date, status
) VALUES
  ('66666666-6666-6666-6666-666666666601', '11111111-1111-1111-1111-111111111111', '55555555-5555-5555-5555-555555555501', 'INV-2026-001', 'Monthly Rent - Unit 101 (Dec 2026)', 16500, 'PHP', '2026-12-05', 'overdue'),
  ('66666666-6666-6666-6666-666666666602', '11111111-1111-1111-1111-111111111111', '55555555-5555-5555-5555-555555555501', 'INV-2026-002', 'Monthly Rent - Unit 101 (Jan 2027)', 16500, 'PHP', '2027-01-05', 'open'),
  ('66666666-6666-6666-6666-666666666603', '11111111-1111-1111-1111-111111111111', '55555555-5555-5555-5555-555555555502', 'INV-2026-003', 'Security Deposit - Unit 201', 39000, 'PHP', '2027-01-10', 'open')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.maintenance_tickets (
  id, organization_id, property_id, unit_id, title, description, priority, status
) VALUES
  ('88888888-8888-8888-8888-888888888801', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222201', '33333333-3333-3333-3333-333333333301', 'Kitchen faucet slow drip', 'The kitchen sink faucet drips slowly even when turned fully off.', 'medium', 'open')
ON CONFLICT (id) DO NOTHING;
