import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { supabaseAdmin } = await import('../src/config/supabase.js');
const { encryptField } = await import('../src/lib/crypto.js');

const ORG_ID = '11111111-1111-1111-1111-111111111111';

// Local & staging demo credentials (NEVER use in production)
const ADMIN_EMAIL = 'admin@gmail.com';
const ADMIN_PASSWORD = 'password';
const PROPERTY_BUCKET = 'property-images';

// Valid tiny 1x1 dark ink PNG data URL for signed sample document preview
const SAMPLE_SIGNATURE_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAECAYAAAC3OK7NAAAAIUlEQVR42mNgYGD4z8DAwMgABXAGXgYGBgY0MVALEAYA1x4CAwL+y9IAAAAASUVORK5CYII=';

interface StorageImageSet {
  coverUrl: string | null;
  galleryUrls: string[];
}

/**
 * Resolves existing property images without ever modifying or deleting Storage assets.
 * Preserves existing DB image URLs first, then checks Supabase Storage `property-images/<org>/<prop>/`.
 */
async function resolvePreservedImagesForProperty(
  propertyId: string,
  existingDbRow?: { cover_image_url?: string | null; gallery_urls?: string[] | null },
): Promise<StorageImageSet> {
  const folder = `${ORG_ID}/${propertyId}`;
  const { data: files, error } = await supabaseAdmin.storage
    .from(PROPERTY_BUCKET)
    .list(folder, { limit: 100, sortBy: { column: 'name', order: 'asc' } });

  if (!error && files && files.length > 0) {
    const urls = files
      .filter((file) => file.id !== null && !file.name.startsWith('.'))
      .map((file) => {
        const { data } = supabaseAdmin.storage
          .from(PROPERTY_BUCKET)
          .getPublicUrl(`${folder}/${file.name}`);
        return { name: file.name, url: data.publicUrl };
      });

    if (urls.length > 0) {
      const cover =
        urls.find((entry) => entry.name.toLowerCase().startsWith('cover'))?.url ??
        urls[0]?.url ??
        existingDbRow?.cover_image_url ??
        null;

      const gallery = urls
        .filter((entry) => entry.url !== cover)
        .map((entry) => entry.url);

      return {
        coverUrl: cover,
        galleryUrls:
          gallery.length > 0
            ? gallery
            : Array.isArray(existingDbRow?.gallery_urls)
              ? existingDbRow.gallery_urls
              : [],
      };
    }
  }

  return {
    coverUrl: existingDbRow?.cover_image_url ?? null,
    galleryUrls: Array.isArray(existingDbRow?.gallery_urls)
      ? existingDbRow.gallery_urls
      : [],
  };
}

async function ensureAdminAuthUser(): Promise<string> {
  const { data: listData, error: listError } = await supabaseAdmin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listError) {
    throw new Error(`Failed to list auth users: ${listError.message}`);
  }

  const users = (listData.users ?? []) as Array<{ id: string; email?: string }>;
  const existing = users.find(
    (u) => u.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );

  if (existing) {
    const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(existing.id, {
      password: ADMIN_PASSWORD,
      email_confirm: true,
      user_metadata: {
        full_name: 'Ariane Mendoza',
        organization_id: ORG_ID,
        role: 'owner',
      },
    });
    if (updateErr) {
      throw new Error(`Failed to update existing admin auth user: ${updateErr.message}`);
    }
    return existing.id;
  }

  const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    email_confirm: true,
    user_metadata: {
      full_name: 'Ariane Mendoza',
      organization_id: ORG_ID,
      role: 'owner',
    },
  });

  if (createError || !created.user) {
    throw new Error(`Failed to create admin auth user: ${createError?.message}`);
  }

  return created.user.id;
}

async function seed() {
  console.log('🌱 Starting idempotent encrypted database seed (Storage untouched)...');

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

  // 2. Test Admin Auth User + Profile (`owner` grants full RBAC permissions)
  const ownerId = await ensureAdminAuthUser();
  const { error: profileError } = await supabaseAdmin.from('profiles').upsert(
    {
      id: ownerId,
      organization_id: ORG_ID,
      role: 'owner',
      full_name: 'Ariane Mendoza',
      email: ADMIN_EMAIL,
      phone: encryptField('+63 917 555 0100'),
      avatar_url: null,
      is_active: true,
    },
    { onConflict: 'id' },
  );
  if (profileError) throw new Error(`Owner profile seed failed: ${profileError.message}`);
  console.log(`✓ Testing owner account seeded (${ADMIN_EMAIL} / ${ADMIN_PASSWORD})`);

  // 3. Properties (read existing DB image columns + Storage bucket without ever wiping images)
  const { data: existingProps } = await supabaseAdmin
    .from('properties')
    .select('id, cover_image_url, gallery_urls')
    .eq('organization_id', ORG_ID);

  const existingPropMap = new Map(
    (existingProps ?? []).map((p) => [p.id as string, p]),
  );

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
      const images = await resolvePreservedImagesForProperty(
        prop.id,
        existingPropMap.get(prop.id),
      );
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
  console.log(`✓ ${propertyRows.length} properties seeded (existing Storage & DB images preserved)`);

  // 4. Units (101 occupied, 102 vacant, 201 reserved, 202 vacant)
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
  console.log('✓ 4 units seeded');

  // 5. CRM Clients (encrypts phone & notes per ClientsService; keeps email searchable)
  const clients = [
    {
      id: '44444444-4444-4444-4444-444444444401',
      organization_id: ORG_ID,
      assigned_agent_id: ownerId,
      full_name: 'Elena Reyes',
      email: 'elena.reyes@example.com',
      phone: encryptField('+63 917 222 0101'),
      client_type: 'tenant',
      tags: ['rent', 'residential', 'long-term'],
      budget_min: 15000,
      budget_max: 20000,
      preferred_location: 'Daet',
      source: 'website',
      lead_score: 92,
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
      tags: ['sale', 'high-budget', 'residential'],
      budget_min: 4000000,
      budget_max: 5500000,
      preferred_location: 'Labo / Daet',
      source: 'scheduler',
      lead_score: 88,
      notes: encryptField(
        'Interested in Breezeview Modern Bungalow and reserving Unit 201. Pre-approved for bank financing.',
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
      tags: ['rent', 'daet', '2br'],
      budget_min: 16000,
      budget_max: 22000,
      preferred_location: 'Daet',
      source: 'website',
      lead_score: 74,
      notes: encryptField('Inquired about 2BR units for Q1 move-in.'),
    },
  ];

  const { error: clientsError } = await supabaseAdmin
    .from('clients')
    .upsert(clients, { onConflict: 'id' });
  if (clientsError) throw new Error(`Clients seed failed: ${clientsError.message}`);
  console.log('✓ 3 CRM clients seeded with lead tags & encrypted PII');

  // 6. Leases (1 active, 1 pending_signature)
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
      status: 'pending_signature',
    },
  ];

  const { error: leasesError } = await supabaseAdmin
    .from('leases')
    .upsert(leases, { onConflict: 'id' });
  if (leasesError) throw new Error(`Leases seed failed: ${leasesError.message}`);
  console.log('✓ 2 leases seeded (1 active, 1 pending_signature)');

  // 7. Invoices (1 paid, 1 overdue, 2 open) & Payment Ledger Row
  const invoices = [
    {
      id: '66666666-6666-6666-6666-666666666600',
      organization_id: ORG_ID,
      lease_id: '55555555-5555-5555-5555-555555555501',
      invoice_number: 'INV-2026-000',
      description: 'Monthly Rent - Unit 101 (Nov 2026)',
      amount: 16500,
      currency: 'PHP',
      due_date: '2026-11-05',
      status: 'paid',
      paid_at: '2026-11-04T08:15:00.000Z',
    },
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

  const { error: payError } = await supabaseAdmin.from('payments').upsert(
    {
      id: '99999999-9999-9999-9999-999999999901',
      organization_id: ORG_ID,
      invoice_id: '66666666-6666-6666-6666-666666666600',
      provider: 'manual',
      provider_reference: 'manual_seed_nov2026',
      amount: 16500,
      currency: 'PHP',
      payment_method: 'bank_transfer',
      reference_no: 'BPI-2026-88412',
      status: 'succeeded',
      receipt_number: 'RCPT-2026-000001',
      paid_at: '2026-11-04T08:15:00.000Z',
    },
    { onConflict: 'id' },
  );
  if (payError) throw new Error(`Payments seed failed: ${payError.message}`);
  console.log('✓ 4 invoices & 1 settled payment seeded');

  // 8. Viewing Inquiry & Message Logs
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

  const messageLogs = [
    {
      id: 'aaaa1111-1111-1111-1111-111111111101',
      organization_id: ORG_ID,
      client_id: '44444444-4444-4444-4444-444444444403',
      channel: 'email',
      direction: 'outbound',
      subject: 'Your Inquiry for Solstice Residences Tower A — Vanguard Realty Group',
      body: 'Hi Camille Navarro, thank you for inquiring about Solstice Residences Tower A (Daet). Pick a viewing slot directly in-app: /properties/solstice-residences-tower-a?book=true',
      status: 'sent',
    },
    {
      id: 'aaaa1111-1111-1111-1111-111111111102',
      organization_id: ORG_ID,
      client_id: '44444444-4444-4444-4444-444444444402',
      channel: 'email',
      direction: 'outbound',
      subject: 'Viewing Confirmed: Breezeview Modern Bungalow',
      body: 'Hi Marco Santos, your private walkthrough for Breezeview Modern Bungalow is confirmed.',
      status: 'sent',
    },
  ];
  const { error: msgError } = await supabaseAdmin
    .from('message_logs')
    .upsert(messageLogs, { onConflict: 'id' });
  if (msgError) throw new Error(`Message logs seed failed: ${msgError.message}`);
  console.log('✓ Viewing inquiry & message logs seeded');

  // 9. Automation Sequences, Enrollments, Deal Templates & Tasks
  const { error: seqErr } = await supabaseAdmin.from('automation_sequences').upsert(
    {
      id: 'bbbb1111-1111-1111-1111-111111111101',
      organization_id: ORG_ID,
      name: 'Prospect Viewing Follow-Up Sequence',
      trigger_event: 'inquiry_created',
      is_active: true,
      steps: [
        {
          delay_hours: 24,
          channel: 'email',
          subject: 'Book your private tour for {{property_title}}',
          body_template:
            'Hi {{client_name}}, spaces are filling up at {{property_title}}. Pick your preferred time here: {{booking_link}}',
        },
        {
          delay_hours: 72,
          channel: 'email',
          subject: 'Any questions about {{property_title}}?',
          body_template:
            'Hi {{client_name}}, reply anytime or message our AI concierge inside {{organization_name}}.',
        },
      ],
    },
    { onConflict: 'id' },
  );
  if (seqErr) throw new Error(`Sequence seed failed: ${seqErr.message}`);

  const nextRunIso = new Date(Date.now() + 12 * 3600 * 1000).toISOString();
  const { error: enrErr } = await supabaseAdmin.from('sequence_enrollments').upsert(
    {
      id: 'cccc1111-1111-1111-1111-111111111101',
      organization_id: ORG_ID,
      sequence_id: 'bbbb1111-1111-1111-1111-111111111101',
      client_id: '44444444-4444-4444-4444-444444444403',
      property_id: '22222222-2222-2222-2222-222222222201',
      current_step: 0,
      next_run_at: nextRunIso,
      status: 'active',
    },
    { onConflict: 'id' },
  );
  if (enrErr) throw new Error(`Enrollment seed failed: ${enrErr.message}`);

  const { error: tplErr } = await supabaseAdmin.from('deal_stage_templates').upsert(
    [
      {
        id: 'dddd1111-1111-1111-1111-111111111101',
        organization_id: ORG_ID,
        trigger_stage: 'pending_signature',
        tasks: [
          {
            title: 'Send lease agreement for in-app signature',
            description: 'Generate from Document Studio and collect resident signature.',
            offset_days: 1,
            default_assignee_role: 'agent',
          },
          {
            title: 'Confirm security deposit invoice settlement',
            offset_days: 3,
            default_assignee_role: 'manager',
          },
        ],
      },
      {
        id: 'dddd1111-1111-1111-1111-111111111102',
        organization_id: ORG_ID,
        trigger_stage: 'active',
        tasks: [
          {
            title: 'Complete Move-In Inspection Checklist',
            offset_days: 0,
            default_assignee_role: 'agent',
          },
          {
            title: 'Deliver Resident Welcome Packet',
            offset_days: 1,
            default_assignee_role: 'manager',
          },
        ],
      },
    ],
    { onConflict: 'organization_id,trigger_stage' },
  );
  if (tplErr) throw new Error(`Deal templates seed failed: ${tplErr.message}`);

  const today = new Date().toISOString().slice(0, 10);
  const inTwoDays = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  const tasks = [
    {
      id: 'eeee1111-1111-1111-1111-111111111101',
      organization_id: ORG_ID,
      linked_type: 'lease',
      linked_id: '55555555-5555-5555-5555-555555555501',
      title: 'Archive executed lease for Unit 101',
      description: 'Signed in Document Studio and verified move-in keys.',
      assigned_to: ownerId,
      due_date: today,
      status: 'done',
    },
    {
      id: 'eeee1111-1111-1111-1111-111111111102',
      organization_id: ORG_ID,
      linked_type: 'lease',
      linked_id: '55555555-5555-5555-5555-555555555502',
      title: 'Collect in-app signature from Marco Santos (Unit 201)',
      description: 'Review Offer Sheet & Lease Agreement inside Document Studio.',
      assigned_to: ownerId,
      due_date: inTwoDays,
      status: 'in_progress',
    },
    {
      id: 'eeee1111-1111-1111-1111-111111111103',
      organization_id: ORG_ID,
      linked_type: 'property',
      linked_id: '22222222-2222-2222-2222-222222222201',
      title: 'Schedule Unit 102 deep cleaning prior to viewing',
      description: 'Coordinate housekeeping and verify lighting fixtures.',
      assigned_to: ownerId,
      due_date: inTwoDays,
      status: 'todo',
    },
  ];
  const { error: taskErr } = await supabaseAdmin
    .from('tasks')
    .upsert(tasks, { onConflict: 'id' });
  if (taskErr) throw new Error(`Tasks seed failed: ${taskErr.message}`);
  console.log('✓ Automation sequences, enrollments, templates & 3 tasks seeded');

  // 10. In-App Document Studio Documents (including 1 signed sample)
  const documents = [
    {
      id: 'ffff1111-1111-1111-1111-111111111101',
      organization_id: ORG_ID,
      title: 'Residential Lease Agreement — Unit 101 (Elena Reyes)',
      category: 'lease',
      linked_type: 'lease',
      linked_id: '55555555-5555-5555-5555-555555555501',
      content_markdown: `# Residential Lease Agreement\n\n**Lessor:** Vanguard Realty Group  \n**Lessee:** Elena Reyes (elena.reyes@example.com)  \n**Property:** Solstice Residences Tower A — Unit 101\n\n---\n\n## Term & Monthly Rent\n- **Term:** 2026-06-01 to 2027-05-31\n- **Monthly Rent:** PHP 16,500\n- **Security Deposit:** PHP 33,000`,
      status: 'signed',
      signed_by: 'Elena Reyes',
      signed_at: '2026-05-28T09:30:00.000Z',
      signature_data_url: SAMPLE_SIGNATURE_DATA_URL,
      version: 2,
      updated_by: ownerId,
    },
    {
      id: 'ffff1111-1111-1111-1111-111111111102',
      organization_id: ORG_ID,
      title: 'Offer & Reservation Sheet — Unit 201 (Marco Santos)',
      category: 'offer',
      linked_type: 'lease',
      linked_id: '55555555-5555-5555-5555-555555555502',
      content_markdown: `# Property Offer & Reservation Sheet\n\n**Client:** Marco Santos  \n**Property:** Solstice Residences Tower A — Unit 201  \n**Monthly Rate:** PHP 19,500  \n**Target Move-In:** 2027-01-15`,
      status: 'sent',
      version: 1,
      updated_by: ownerId,
    },
    {
      id: 'ffff1111-1111-1111-1111-111111111103',
      organization_id: ORG_ID,
      title: 'Move-In Inspection Checklist Template',
      category: 'checklist',
      linked_type: 'property',
      linked_id: '22222222-2222-2222-2222-222222222201',
      content_markdown: `# Move-In Inspection Checklist\n\n- [ ] Verify main door & mailbox keys\n- [ ] Inspect kitchen sink plumbing & cabinetry\n- [ ] Record initial water & electric meter readings`,
      status: 'draft',
      version: 1,
      updated_by: ownerId,
    },
    {
      id: 'ffff1111-1111-1111-1111-111111111104',
      organization_id: ORG_ID,
      title: 'Vanguard Realty — In-App Team Playbook',
      category: 'internal_doc',
      linked_type: 'organization',
      linked_id: ORG_ID,
      content_markdown: `# Vanguard Realty Group — Operations Guide\n\nAll lead capture, viewing bookings, lease checklists, in-app signatures, vendor dispatches, and KPI exports operate directly inside this workspace.`,
      status: 'draft',
      version: 1,
      updated_by: ownerId,
    },
  ];

  const { error: docsErr } = await supabaseAdmin
    .from('documents')
    .upsert(documents, { onConflict: 'id' });
  if (docsErr) throw new Error(`Documents seed failed: ${docsErr.message}`);
  console.log('✓ 4 Document Studio records seeded (1 signed, 1 sent, 2 drafts)');

  // 11. Vendors (encrypt email & phone per vendors.routes.ts) & Maintenance Tickets
  const vendors = [
    {
      id: '12121212-1212-1212-1212-121212121201',
      organization_id: ORG_ID,
      name: 'Bicol Metro Plumbing & HVAC',
      specialty: 'plumbing',
      email: encryptField('dispatch@bicolplumbing.ph'),
      phone: encryptField('+63 917 880 1122'),
    },
    {
      id: '12121212-1212-1212-1212-121212121202',
      organization_id: ORG_ID,
      name: 'Camarines Electrical & Solar Works',
      specialty: 'electrical',
      email: encryptField('service@camarinessolar.ph'),
      phone: encryptField('+63 918 770 3344'),
    },
  ];

  const { error: vendorErr } = await supabaseAdmin
    .from('vendors')
    .upsert(vendors, { onConflict: 'id' });
  if (vendorErr) throw new Error(`Vendors seed failed: ${vendorErr.message}`);

  const tickets = [
    {
      id: '88888888-8888-8888-8888-888888888801',
      organization_id: ORG_ID,
      property_id: '22222222-2222-2222-2222-222222222201',
      unit_id: '33333333-3333-3333-3333-333333333301',
      assigned_to: ownerId,
      assigned_vendor_id: '12121212-1212-1212-1212-121212121201',
      scheduled_date: inTwoDays,
      estimated_cost: 1800,
      actual_cost: null,
      title: 'Kitchen faucet slow drip',
      description: 'The kitchen sink faucet drips slowly even when turned fully off.',
      priority: 'medium',
      status: 'open',
      attachment_paths: [],
    },
    {
      id: '88888888-8888-8888-8888-888888888802',
      organization_id: ORG_ID,
      property_id: '22222222-2222-2222-2222-222222222201',
      unit_id: '33333333-3333-3333-3333-333333333302',
      assigned_to: ownerId,
      assigned_vendor_id: '12121212-1212-1212-1212-121212121202',
      scheduled_date: today,
      estimated_cost: 3500,
      actual_cost: 3450,
      title: 'Hallway LED ballast replacement',
      description: 'Replaced flickering corridor LED driver and tested backup power transfer.',
      priority: 'low',
      status: 'resolved',
      attachment_paths: [],
    },
  ];
  const { error: ticketError } = await supabaseAdmin
    .from('maintenance_tickets')
    .upsert(tickets, { onConflict: 'id' });
  if (ticketError) throw new Error(`Maintenance ticket seed failed: ${ticketError.message}`);
  console.log('✓ 2 encrypted vendors & 2 maintenance tickets seeded');

  // 12. Agent Availability & Sample Appointments
  const availabilityRows = [1, 2, 3, 4, 5, 6].map((day) => ({
    organization_id: ORG_ID,
    agent_id: ownerId,
    day_of_week: day,
    start_time: '09:00:00',
    end_time: '17:00:00',
    is_active: true,
  }));
  const { error: availErr } = await supabaseAdmin
    .from('agent_availability')
    .upsert(availabilityRows, { onConflict: 'agent_id,day_of_week' });
  if (availErr) throw new Error(`Availability seed failed: ${availErr.message}`);

  const tomorrow10 = new Date(Date.now() + 86400000);
  tomorrow10.setUTCHours(10, 0, 0, 0);
  const tomorrow11 = new Date(tomorrow10.getTime() + 3600 * 1000);

  const pastStart = new Date(Date.now() - 3 * 86400000);
  pastStart.setUTCHours(14, 0, 0, 0);
  const pastEnd = new Date(pastStart.getTime() + 3600 * 1000);

  const appointments = [
    {
      id: '13131313-1313-1313-1313-131313131301',
      organization_id: ORG_ID,
      property_id: '22222222-2222-2222-2222-222222222201',
      unit_id: '33333333-3333-3333-3333-333333333302',
      agent_id: ownerId,
      client_id: '44444444-4444-4444-4444-444444444403',
      title: 'Private Viewing: Solstice Unit 102 — Camille Navarro',
      start_at: tomorrow10.toISOString(),
      end_at: tomorrow11.toISOString(),
      status: 'confirmed',
      notes: 'Show parking slot and backup power room.',
    },
    {
      id: '13131313-1313-1313-1313-131313131302',
      organization_id: ORG_ID,
      property_id: '22222222-2222-2222-2222-222222222202',
      agent_id: ownerId,
      client_id: '44444444-4444-4444-4444-444444444402',
      title: 'Walkthrough: Breezeview Modern Bungalow — Marco Santos',
      start_at: pastStart.toISOString(),
      end_at: pastEnd.toISOString(),
      status: 'completed',
      notes: 'Client confirmed pre-approval.',
    },
  ];
  const { error: apptErr } = await supabaseAdmin
    .from('appointments')
    .upsert(appointments, { onConflict: 'id' });
  if (apptErr) throw new Error(`Appointments seed failed: ${apptErr.message}`);
  console.log('✓ Agent availability & 2 appointments seeded');

  // 13. Expenses, KPI Snapshots & In-App Notifications
  const expenses = [
    {
      id: '14141414-1414-1414-1414-141414141401',
      organization_id: ORG_ID,
      property_id: '22222222-2222-2222-2222-222222222201',
      unit_id: '33333333-3333-3333-3333-333333333302',
      maintenance_ticket_id: '88888888-8888-8888-8888-888888888802',
      category: 'maintenance',
      description: 'Maintenance: Hallway LED ballast replacement',
      amount: 3450,
      currency: 'PHP',
      incurred_at: today,
    },
    {
      id: '14141414-1414-1414-1414-141414141402',
      organization_id: ORG_ID,
      property_id: '22222222-2222-2222-2222-222222222201',
      category: 'utilities',
      description: 'Common area water & lobby lighting (Monthly)',
      amount: 2150,
      currency: 'PHP',
      incurred_at: today,
    },
  ];
  const { error: expErr } = await supabaseAdmin
    .from('expenses')
    .upsert(expenses, { onConflict: 'id' });
  if (expErr) throw new Error(`Expenses seed failed: ${expErr.message}`);

  const snapshots = [
    {
      id: '15151515-1515-1515-1515-151515151501',
      organization_id: ORG_ID,
      period_start: '2026-11-01',
      period_end: '2026-11-30',
      metrics: {
        currency: 'PHP',
        active_leads: 2,
        total_clients: 3,
        conversion_rate_percent: 66.7,
        total_units: 4,
        occupied_units: 1,
        occupancy_rate_percent: 25.0,
        rent_collected: 16500,
        overdue_amount: 0,
        open_invoices_amount: 16500,
        maintenance_spend: 0,
        total_expenses: 2150,
        net_operating_income: 14350,
        open_tasks_count: 2,
        upcoming_appointments_count: 1,
      },
    },
    {
      id: '15151515-1515-1515-1515-151515151502',
      organization_id: ORG_ID,
      period_start: '2026-12-01',
      period_end: today,
      metrics: {
        currency: 'PHP',
        active_leads: 1,
        total_clients: 3,
        conversion_rate_percent: 66.7,
        total_units: 4,
        occupied_units: 1,
        occupancy_rate_percent: 25.0,
        rent_collected: 16500,
        overdue_amount: 16500,
        open_invoices_amount: 55500,
        maintenance_spend: 3450,
        total_expenses: 5600,
        net_operating_income: 10900,
        open_tasks_count: 2,
        upcoming_appointments_count: 1,
      },
    },
  ];
  const { error: snapErr } = await supabaseAdmin
    .from('kpi_snapshots')
    .upsert(snapshots, { onConflict: 'id' });
  if (snapErr) throw new Error(`Snapshots seed failed: ${snapErr.message}`);

  const notifications = [
    {
      id: '16161616-1616-1616-1616-161616161601',
      organization_id: ORG_ID,
      user_id: ownerId,
      title: 'New Lead Assigned: Camille Navarro',
      message: 'Camille Navarro inquired about Solstice Residences Tower A (Score 74/100).',
      link_path: '/dashboard/clients',
      is_read: false,
    },
    {
      id: '16161616-1616-1616-1616-161616161602',
      organization_id: ORG_ID,
      user_id: ownerId,
      title: 'Lease Pending Signature: Unit 201',
      message: 'Offer Sheet & Lease Agreement ready in Document Studio for Marco Santos.',
      link_path: '/dashboard/documents',
      is_read: false,
    },
  ];
  const { error: notifErr } = await supabaseAdmin
    .from('notifications')
    .upsert(notifications, { onConflict: 'id' });
  if (notifErr) throw new Error(`Notifications seed failed: ${notifErr.message}`);

  console.log('✓ Expenses, KPI snapshots & unread notifications seeded');
  console.log('\n✅ Complete idempotent database seed finished cleanly (Storage untouched).');
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
