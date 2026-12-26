import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { supabaseAdmin } = await import('../src/config/supabase.js');
const { encryptField } = await import('../src/lib/crypto.js');

const ORG_ID = '11111111-1111-1111-1111-111111111111';
const OWNER_EMAIL = 'owner@vanguardrealty.ph';
const OWNER_PASSWORD = 'Password123!';

const PROPERTY_BUCKET = 'property-images';

interface StorageImageSet {
  coverUrl: string | null;
  galleryUrls: string[];
}

async function resolveStorageImagesForProperty(
  propertyId: string,
  fallback: StorageImageSet,
): Promise<StorageImageSet> {
  const folder = `${ORG_ID}/${propertyId}`;
  const { data: files, error } = await supabaseAdmin.storage
    .from(PROPERTY_BUCKET)
    .list(folder, { limit: 100, sortBy: { column: 'name', order: 'asc' } });

  if (error || !files || files.length === 0) {
    return fallback;
  }

  const urls = files
    .filter((file) => file.id !== null && !file.name.startsWith('.'))
    .map((file) => {
      const { data } = supabaseAdmin.storage
        .from(PROPERTY_BUCKET)
        .getPublicUrl(`${folder}/${file.name}`);
      return { name: file.name, url: data.publicUrl };
    });

  if (urls.length === 0) {
    return fallback;
  }

  const cover =
    urls.find((entry) => entry.name.toLowerCase().startsWith('cover'))?.url ??
    urls[0]?.url ??
    fallback.coverUrl;

  const gallery = urls
    .filter((entry) => entry.url !== cover)
    .map((entry) => entry.url);

  return {
    coverUrl: cover,
    galleryUrls: gallery.length > 0 ? gallery : fallback.galleryUrls,
  };
}

async function ensureOwnerAuthUser(): Promise<string> {
  const { data: listData, error: listError } = await supabaseAdmin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listError) {
    throw new Error(`Failed to list auth users: ${listError.message}`);
  }

  const existing = listData.users.find(
    (u) => u.email?.toLowerCase() === OWNER_EMAIL.toLowerCase(),
  );

  if (existing) {
    const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(existing.id, {
      password: OWNER_PASSWORD,
      email_confirm: true,
      user_metadata: {
        full_name: 'Ariane Mendoza',
        organization_id: ORG_ID,
        role: 'owner',
      },
    });
    if (updateErr) {
      throw new Error(`Failed to update existing owner auth user: ${updateErr.message}`);
    }
    return existing.id;
  }

  const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
    email: OWNER_EMAIL,
    password: OWNER_PASSWORD,
    email_confirm: true,
    user_metadata: {
      full_name: 'Ariane Mendoza',
      organization_id: ORG_ID,
      role: 'owner',
    },
  });

  if (createError || !created.user) {
    throw new Error(`Failed to create owner auth user: ${createError?.message}`);
  }

  return created.user.id;
}

async function seed() {
  console.log('🌱 Starting encrypted Supabase database seed...');

  // 1. Organization (encrypts contact_phone per ProfilesService/PropertiesService)
  const { error: orgError } = await supabaseAdmin.from('organizations').upsert(
    {
      id: ORG_ID,
      name: 'Vanguard Realty Group',
      slug: 'vanguard-realty',
      logo_url: null,
      contact_email: 'hello@vanguardrealty.ph',
      contact_phone: encryptField('+63 917 555 0142'),
      address: '42 Vinzons Avenue, Daet, Camarines Norte',
      currency: 'PHP',
      settings: {
        billing: {
          invoice_prefix: 'INV',
          late_fee_percent: 2,
          tax_rate_percent: 0,
          payment_terms_days: 14,
        },
        public_site: {
          tagline: 'Curated residential and commercial properties.',
          hero_title: 'Find Your Next Space with Vanguard Realty',
          show_agent_contact: true,
          allow_public_inquiries: true,
        },
      },
    },
    { onConflict: 'id' },
  );
  if (orgError) throw new Error(`Organization seed failed: ${orgError.message}`);
  console.log('✓ Organization seeded (contact_phone encrypted)');

  // 2. Auth Owner User + Profile (encrypts phone per ProfilesService)
  const ownerId = await ensureOwnerAuthUser();
  const { error: profileError } = await supabaseAdmin.from('profiles').upsert(
    {
      id: ownerId,
      organization_id: ORG_ID,
      role: 'owner',
      full_name: 'Ariane Mendoza',
      email: OWNER_EMAIL,
      phone: encryptField('+63 917 555 0100'),
      avatar_url: null,
      is_active: true,
    },
    { onConflict: 'id' },
  );
  if (profileError) throw new Error(`Owner profile seed failed: ${profileError.message}`);
  console.log(`✓ Owner user & profile seeded (${OWNER_EMAIL} / ${OWNER_PASSWORD})`);

  // 3. Properties (dynamically linked to uploaded files in Supabase Storage `property-images`)
  const propertyDefinitions = [
    {
      id: '22222222-2222-2222-2222-222222222201',
      title: 'Solstice Residences Tower A',
      slug: 'solstice-residences-tower-a',
      description:
        'Modern mid-rise residential building with retail ground floor, 24/7 security, and backup power.',
      property_type: 'residential',
      status: 'published',
      address_line1: '42 Vinzons Avenue',
      city: 'Daet',
      state: 'Camarines Norte',
      postal_code: '4600',
      country: 'PH',
      price: 18000,
      listing_type: 'rent',
      bedrooms: 2,
      bathrooms: 1,
      area_sqft: 560,
      amenities: ['24/7 Security', 'Elevator', 'Parking', 'Backup Generator'],
    },
    {
      id: '22222222-2222-2222-2222-222222222202',
      title: 'Breezeview Modern Bungalow',
      slug: 'breezeview-modern-bungalow',
      description:
        'Single-detached 3-bedroom home with landscaped garden, lap pool, carport, and solar-ready roof.',
      property_type: 'residential',
      status: 'published',
      address_line1: 'Block 7 Lot 12 Maharlika Subdivision',
      city: 'Labo',
      state: 'Camarines Norte',
      postal_code: '4604',
      country: 'PH',
      price: 4850000,
      listing_type: 'sale',
      bedrooms: 3,
      bathrooms: 2,
      area_sqft: 1378,
      amenities: ['Swimming Pool', 'Carport', 'Garden', 'Gated Community', 'Solar Ready'],
    },
    {
      id: '22222222-2222-2222-2222-222222222203',
      title: 'Central Plaza Corner Lot',
      slug: 'central-plaza-corner-lot',
      description:
        'Prime commercial corner lot ideal for boutique office, clubhouse, or lifestyle plaza development.',
      property_type: 'commercial',
      status: 'draft',
      address_line1: 'Corner J. Lukban & F. Pimentel St.',
      city: 'Daet',
      state: 'Camarines Norte',
      postal_code: '4600',
      country: 'PH',
      price: 9200000,
      listing_type: 'sale',
      bedrooms: null,
      bathrooms: null,
      area_sqft: 3660,
      amenities: ['Corner Lot', 'High Foot Traffic', 'Main Road Access'],
    },
    {
      id: '22222222-2222-2222-2222-222222222204',
      title: 'Palm Cove Resort Villa',
      slug: 'palm-cove-resort-villa',
      description:
        'Coastal sanctuary with private tiled lap pool, timber sun deck, landscaped palms, and airy dining veranda.',
      property_type: 'residential',
      status: 'published',
      address_line1: '18 Bagasbas Coastal Road',
      city: 'Daet',
      state: 'Camarines Norte',
      postal_code: '4600',
      country: 'PH',
      price: 7600000,
      listing_type: 'sale',
      bedrooms: 4,
      bathrooms: 3,
      area_sqft: 2450,
      amenities: ['Private Lap Pool', 'Coastal View', 'Sun Deck', 'Guest Pavilion'],
    },
    {
      id: '22222222-2222-2222-2222-222222222205',
      title: 'Fairway Ridge Mixed-Use Estate',
      slug: 'fairway-ridge-mixed-use-estate',
      description:
        'Master-planned ridge community featuring executive residences, private clubhouse, courts, and golf fairway views.',
      property_type: 'mixed_use',
      status: 'published',
      address_line1: 'Lot 8 Fairway Ridge Drive',
      city: 'Tagaytay',
      state: 'Cavite',
      postal_code: '4120',
      country: 'PH',
      price: 65000,
      listing_type: 'rent',
      bedrooms: 3,
      bathrooms: 2.5,
      area_sqft: 1920,
      amenities: ['Clubhouse', 'Tennis Courts', 'Golf View', 'Gated Security'],
    },
    {
      id: '22222222-2222-2222-2222-222222222206',
      title: 'Vinzons Minimalist Atelier',
      slug: 'vinzons-minimalist-atelier',
      description:
        'Sunlit architectural residence with clean white geometric facade, minimalist kitchen, and private garden courtyard.',
      property_type: 'residential',
      status: 'published',
      address_line1: '105 Magang Parkway',
      city: 'Daet',
      state: 'Camarines Norte',
      postal_code: '4600',
      country: 'PH',
      price: 32000,
      listing_type: 'rent',
      bedrooms: 2,
      bathrooms: 2,
      area_sqft: 1180,
      amenities: ['Private Courtyard', 'Fiber Ready', 'Smart Lock', 'Covered Parking'],
    },
  ];

  const propertyRows = await Promise.all(
    propertyDefinitions.map(async (prop) => {
      const images = await resolveStorageImagesForProperty(prop.id, {
        coverUrl: null,
        galleryUrls: [],
      });
      return {
        ...prop,
        organization_id: ORG_ID,
        created_by: ownerId,
        cover_image_url: images.coverUrl,
        gallery_urls: images.galleryUrls,
      };
    }),
  );

  const { error: propError } = await supabaseAdmin
    .from('properties')
    .upsert(propertyRows, { onConflict: 'id' });
  if (propError) throw new Error(`Properties seed failed: ${propError.message}`);
  console.log(`✓ ${propertyRows.length} properties seeded with Supabase Storage images`);

  // 4. Units (101, 102, 201, 202)
  const units = [
    {
      id: '33333333-3333-3333-3333-333333333301',
      organization_id: ORG_ID,
      property_id: '22222222-2222-2222-2222-222222222201',
      unit_number: '101',
      floor: 1,
      bedrooms: 1,
      bathrooms: 1,
      area_sqft: 516,
      monthly_rent: 16500,
      status: 'occupied',
    },
    {
      id: '33333333-3333-3333-3333-333333333302',
      organization_id: ORG_ID,
      property_id: '22222222-2222-2222-2222-222222222201',
      unit_number: '102',
      floor: 1,
      bedrooms: 2,
      bathrooms: 1,
      area_sqft: 580,
      monthly_rent: 18000,
      status: 'vacant',
    },
    {
      id: '33333333-3333-3333-3333-333333333303',
      organization_id: ORG_ID,
      property_id: '22222222-2222-2222-2222-222222222201',
      unit_number: '201',
      floor: 2,
      bedrooms: 2,
      bathrooms: 1,
      area_sqft: 610,
      monthly_rent: 19500,
      status: 'reserved',
    },
    {
      id: '33333333-3333-3333-3333-333333333304',
      organization_id: ORG_ID,
      property_id: '22222222-2222-2222-2222-222222222201',
      unit_number: '202',
      floor: 2,
      bedrooms: 2,
      bathrooms: 2,
      area_sqft: 640,
      monthly_rent: 21000,
      status: 'vacant',
    },
  ];

  const { error: unitsError } = await supabaseAdmin
    .from('units')
    .upsert(units, { onConflict: 'id' });
  if (unitsError) throw new Error(`Units seed failed: ${unitsError.message}`);
  console.log('✓ 4 units (101, 102, 201, 202) seeded');

  // 5. CRM Clients (encrypts phone and notes per ClientsService)
  const clients = [
    {
      id: '44444444-4444-4444-4444-444444444401',
      organization_id: ORG_ID,
      assigned_agent_id: ownerId,
      full_name: 'Elena Reyes',
      email: 'elena.reyes@example.com',
      phone: encryptField('+63 917 222 0101'),
      client_type: 'tenant',
      notes: encryptField('Long-term tenant in Unit 101. Prefers digital bank transfers.'),
    },
    {
      id: '44444444-4444-4444-4444-444444444402',
      organization_id: ORG_ID,
      assigned_agent_id: ownerId,
      full_name: 'Marco Santos',
      email: 'marco.santos@example.com',
      phone: encryptField('+63 918 333 0144'),
      client_type: 'buyer',
      notes: encryptField(
        'Interested in Breezeview Modern Bungalow and Unit 201 reserve lease. Pre-approved for bank financing.',
      ),
    },
    {
      id: '44444444-4444-4444-4444-444444444403',
      organization_id: ORG_ID,
      assigned_agent_id: ownerId,
      full_name: 'Camille Navarro',
      email: 'camille.n@example.com',
      phone: encryptField('+63 919 444 0177'),
      client_type: 'lead',
      notes: encryptField('Inquired about 2BR units for Q1 move-in.'),
    },
  ];

  const { error: clientsError } = await supabaseAdmin
    .from('clients')
    .upsert(clients, { onConflict: 'id' });
  if (clientsError) throw new Error(`Clients seed failed: ${clientsError.message}`);
  console.log('✓ 3 CRM clients seeded (phone & notes encrypted)');

  // 6. Leases (1 active, 1 draft)
  const leases = [
    {
      id: '55555555-5555-5555-5555-555555555501',
      organization_id: ORG_ID,
      property_id: '22222222-2222-2222-2222-222222222201',
      unit_id: '33333333-3333-3333-3333-333333333301',
      client_id: '44444444-4444-4444-4444-444444444401',
      start_date: '2026-06-01',
      end_date: '2027-05-31',
      monthly_rent: 16500,
      security_deposit: 33000,
      status: 'active',
    },
    {
      id: '55555555-5555-5555-5555-555555555502',
      organization_id: ORG_ID,
      property_id: '22222222-2222-2222-2222-222222222201',
      unit_id: '33333333-3333-3333-3333-333333333303',
      client_id: '44444444-4444-4444-4444-444444444402',
      start_date: '2027-01-15',
      end_date: '2028-01-14',
      monthly_rent: 19500,
      security_deposit: 39000,
      status: 'draft',
    },
  ];

  const { error: leasesError } = await supabaseAdmin
    .from('leases')
    .upsert(leases, { onConflict: 'id' });
  if (leasesError) throw new Error(`Leases seed failed: ${leasesError.message}`);
  console.log('✓ 2 leases seeded (1 active, 1 draft)');

  // 7. Invoices (1 overdue, 2 open)
  const invoices = [
    {
      id: '66666666-6666-6666-6666-666666666601',
      organization_id: ORG_ID,
      lease_id: '55555555-5555-5555-5555-555555555501',
      invoice_number: 'INV-2026-001',
      description: 'Monthly Rent - Unit 101 (Dec 2026)',
      amount: 16500,
      currency: 'PHP',
      due_date: '2026-12-05',
      status: 'overdue',
    },
    {
      id: '66666666-6666-6666-6666-666666666602',
      organization_id: ORG_ID,
      lease_id: '55555555-5555-5555-5555-555555555501',
      invoice_number: 'INV-2026-002',
      description: 'Monthly Rent - Unit 101 (Jan 2027)',
      amount: 16500,
      currency: 'PHP',
      due_date: '2027-01-05',
      status: 'open',
    },
    {
      id: '66666666-6666-6666-6666-666666666603',
      organization_id: ORG_ID,
      lease_id: '55555555-5555-5555-5555-555555555502',
      invoice_number: 'INV-2026-003',
      description: 'Security Deposit - Unit 201',
      amount: 39000,
      currency: 'PHP',
      due_date: '2027-01-10',
      status: 'open',
    },
  ];

  const { error: invError } = await supabaseAdmin
    .from('invoices')
    .upsert(invoices, { onConflict: 'id' });
  if (invError) throw new Error(`Invoices seed failed: ${invError.message}`);
  console.log('✓ 3 invoices seeded (1 overdue, 2 open)');

  // 8. Viewing Inquiry (encrypts phone & message per PropertiesService/ClientsService)
  const { error: inquiryError } = await supabaseAdmin.from('viewing_inquiries').upsert(
    {
      id: '77777777-7777-7777-7777-777777777701',
      organization_id: ORG_ID,
      property_id: '22222222-2222-2222-2222-222222222201',
      name: 'Camille Navarro',
      email: 'camille.n@example.com',
      phone: encryptField('+63 919 444 0177'),
      message: encryptField(
        'Hi! Would Unit 102 be available for an ocular viewing this Saturday afternoon?',
      ),
      status: 'new',
    },
    { onConflict: 'id' },
  );
  if (inquiryError) throw new Error(`Viewing inquiry seed failed: ${inquiryError.message}`);
  console.log('✓ 1 viewing inquiry seeded (phone & message encrypted)');

  // 9. Maintenance Ticket
  const { error: ticketError } = await supabaseAdmin.from('maintenance_tickets').upsert(
    {
      id: '88888888-8888-8888-8888-888888888801',
      organization_id: ORG_ID,
      property_id: '22222222-2222-2222-2222-222222222201',
      unit_id: '33333333-3333-3333-3333-333333333301',
      assigned_to: ownerId,
      title: 'Kitchen faucet slow drip',
      description: 'The kitchen sink faucet drips slowly even when turned fully off.',
      priority: 'medium',
      status: 'open',
      attachment_paths: [],
    },
    { onConflict: 'id' },
  );
  if (ticketError) throw new Error(`Maintenance ticket seed failed: ${ticketError.message}`);
  console.log('✓ 1 maintenance ticket seeded');

  console.log('\n✅ Database seed completed cleanly.');
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
