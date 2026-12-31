import { Router } from 'express';
import {
  createDocumentSchema,
  documentListQuerySchema,
  renderTemplateSchema,
  signDocumentSchema,
  updateDocumentSchema,
  uuidSchema,
  type DocumentDto,
  type DocumentListQuery,
} from '@real-estate/shared';
import { z } from 'zod';
import { asyncHandler } from '../../common/asyncHandler.js';
import { BadRequestError, NotFoundError } from '../../common/errors.js';
import { createSupabaseUserClient, supabaseAdmin } from '../../config/supabase.js';
import { decryptField } from '../../lib/crypto.js';
import { renderMergeTokens } from '../../lib/mailer.js';
import { authenticate } from '../../middleware/auth.js';
import { requireAuthContext, requireRoles } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';
import { createInAppNotification } from '../notifications/notifications.routes.js';

export interface DocumentTemplateDefinition {
  key: 'lease_agreement' | 'offer_sheet' | 'move_in_checklist' | 'welcome_packet' | 'team_handbook';
  title: string;
  category: DocumentDto['category'];
  description: string;
  tokens: string[];
  body: string;
}

export const DOCUMENT_TEMPLATES: DocumentTemplateDefinition[] = [
  {
    key: 'lease_agreement',
    title: 'Residential Lease Agreement',
    category: 'lease',
    description: 'Standard residential lease pre-filled with tenant, property, unit, and monthly rent terms.',
    tokens: ['organization_name', 'client_name', 'client_email', 'client_phone', 'property_title', 'property_address', 'unit_number', 'monthly_rent', 'security_deposit', 'start_date', 'end_date'],
    body: `# Residential Lease Agreement

**Lessor / Management:** {{organization_name}}  
**Lessee / Tenant:** {{client_name}} ({{client_email}} · {{client_phone}})  
**Property:** {{property_title}} — {{property_address}}  
**Unit:** {{unit_number}}

---

## 1. Lease Term
This lease commences on **{{start_date}}** and continues through **{{end_date}}**.

## 2. Rent & Security Deposit
- **Monthly Rent:** {{monthly_rent}} due on or before the 5th day of each calendar month.
- **Security Deposit:** {{security_deposit}} held for unit inspection and unpaid obligations upon move-out.

## 3. Occupancy & Care
1. The premises shall be used exclusively as a private residence by the named Lessee.
2. Maintenance requests should be submitted directly through the Tenant Portal with supporting photos.
3. No structural alterations or subleasing may occur without written consent from {{organization_name}}.

## 4. Digital Execution
By signing below inside the Real Estate AIO Document Studio, both parties confirm acceptance of the terms stated herein.`,
  },
  {
    key: 'offer_sheet',
    title: 'Property Offer & Reservation Sheet',
    category: 'offer',
    description: 'Formal letter of intent / unit reservation summary for prospective buyers and tenants.',
    tokens: ['organization_name', 'client_name', 'client_email', 'client_phone', 'property_title', 'property_address', 'unit_number', 'monthly_rent', 'start_date'],
    body: `# Property Offer & Reservation Sheet

**Prepared By:** {{organization_name}}  
**Prospective Client:** {{client_name}} ({{client_email}} · {{client_phone}})  
**Selected Property:** {{property_title}} — {{property_address}}  
**Reserved Unit / Lot:** {{unit_number}}

---

## Proposed Terms
- **Proposed Rate / Price:** {{monthly_rent}}
- **Target Move-In / Closing Date:** {{start_date}}
- **Reservation Hold:** Subject to document verification and security deposit confirmation within 48 hours.

## Next Steps
1. Review and sign this offer summary in-app.
2. Complete unit walkthrough or confirm payment schedule inside the dashboard.`,
  },
  {
    key: 'move_in_checklist',
    title: 'Move-In Inspection Checklist',
    category: 'checklist',
    description: 'Room-by-room handover checklist capturing keys, fixtures, and utility readings.',
    tokens: ['organization_name', 'client_name', 'property_title', 'unit_number', 'start_date'],
    body: `# Move-In Inspection Checklist

**Property:** {{property_title}} · **Unit:** {{unit_number}}  
**Resident:** {{client_name}}  
**Inspection Date:** {{start_date}}  
**Managed By:** {{organization_name}}

---

## Handover Verification
- [ ] Main entry keys, access cards, and mailbox keys verified
- [ ] Doors, locks, and window latches operating smoothly
- [ ] Kitchen appliances, sink plumbing, and cabinetry inspected
- [ ] Bathroom fixtures, water pressure, and drainage tested
- [ ] Electrical outlets, lighting fixtures, and HVAC controls tested
- [ ] Water and electricity meter readings photographed and archived

## Notes
Record any pre-existing wear below prior to move-in signature.`,
  },
  {
    key: 'welcome_packet',
    title: 'Resident Welcome Packet',
    category: 'welcome_packet',
    description: 'Plain-language move-in guide covering portal payments, maintenance tickets, and live chat.',
    tokens: ['organization_name', 'client_name', 'property_title', 'unit_number', 'start_date'],
    body: `# Welcome Home to {{property_title}}

Dear **{{client_name}}**,

Welcome to **Unit {{unit_number}}** managed by **{{organization_name}}**. Your move-in begins on **{{start_date}}**.

---

## Everything Inside Your Tenant Portal
- **View Leases & Documents:** Access your signed agreements anytime under *My Home & Leases*.
- **Pay Invoices & Download Receipts:** Settle monthly rent in seconds and save official receipts.
- **Submit Repair Requests:** Attach photos directly to maintenance tickets so our team and vendors can assist quickly.
- **Live Chat Support:** Message our AI Concierge or team specialists 24/7 inside the portal.

We are glad to have you with us!`,
  },
  {
    key: 'team_handbook',
    title: 'Team Operations & System Guide',
    category: 'internal_doc',
    description: 'In-app non-technical operations guide covering leads, leases, document signing, and reporting.',
    tokens: ['organization_name'],
    body: `# {{organization_name}} — In-App Operations Playbook

This built-in guide summarizes our end-to-end team workflow so everything stays inside Real Estate AIO without external tools.

---

## 1. Lead Capture & Automatic Follow-Ups
- Public property inquiries and viewing bookings automatically create CRM Client records, tag leads by interest/location, assign an agent, and enroll the prospect in follow-up sequences.
- Inspect every outbound email/SMS log directly inside the Client drawer timeline.

## 2. Leases, Checklists & In-App Signatures
- Changing a lease stage (` + '`draft`' + ` -> ` + '`pending_signature`' + ` -> ` + '`active`' + `) creates milestone transaction tasks automatically.
- Generate Lease Agreements, Offer Sheets, Checklists, and Welcome Packets inside **Document Studio**, preview side by side, and collect digital signatures on the spot.

## 3. Maintenance, Vendors & Reports
- Assign vetted vendors directly on repair tickets, track estimated vs. actual costs, and log resolved costs straight into **Expenses & KPI Reports** automatically.`,
  },
];

export const documentsRouter = Router();
documentsRouter.use(authenticate);

documentsRouter.get(
  '/templates',
  requireRoles('owner', 'manager', 'agent'),
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: DOCUMENT_TEMPLATES });
  }),
);

documentsRouter.get(
  '/',
  validate(documentListQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const query = req.query as unknown as DocumentListQuery;
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 50);
    const offset = (page - 1) * limit;

    let q = client
      .from('documents')
      .select('*', { count: 'exact' })
      .eq('organization_id', auth.organizationId)
      .order('updated_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (query.category) q = q.eq('category', query.category);
    if (query.status) q = q.eq('status', query.status);
    if (query.linked_type) q = q.eq('linked_type', query.linked_type);
    if (query.linked_id) q = q.eq('linked_id', query.linked_id);
    if (query.search) {
      q = q.or(`title.ilike.%${query.search}%,content_markdown.ilike.%${query.search}%`);
    }

    const { data, error, count } = await q;
    if (error) throw new BadRequestError(error.message);

    res.json({
      success: true,
      data: data ?? [],
      meta: { page, limit, total: count ?? 0 },
    });
  }),
);

documentsRouter.post(
  '/render-template',
  requireRoles('owner', 'manager', 'agent'),
  validate(renderTemplateSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const body = req.body as z.infer<typeof renderTemplateSchema>;
    const template = DOCUMENT_TEMPLATES.find((t) => t.key === body.template_key);
    if (!template) throw new NotFoundError('Document template not found');

    const { data: org } = await supabaseAdmin
      .from('organizations')
      .select('name, currency')
      .eq('id', auth.organizationId)
      .maybeSingle();

    let leaseRow: Record<string, unknown> | null = null;
    if (body.lease_id) {
      const { data } = await supabaseAdmin
        .from('leases')
        .select('*')
        .eq('id', body.lease_id)
        .eq('organization_id', auth.organizationId)
        .maybeSingle();
      leaseRow = data as Record<string, unknown> | null;
    }

    const resolvedPropertyId = body.property_id ?? (leaseRow?.property_id as string | undefined);
    const resolvedUnitId = body.unit_id ?? (leaseRow?.unit_id as string | undefined);
    const resolvedClientId = body.client_id ?? (leaseRow?.client_id as string | undefined);

    const [propRes, unitRes, clientRes] = await Promise.all([
      resolvedPropertyId
        ? supabaseAdmin
            .from('properties')
            .select('title, address_line1, city, price')
            .eq('id', resolvedPropertyId)
            .eq('organization_id', auth.organizationId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      resolvedUnitId
        ? supabaseAdmin
            .from('units')
            .select('unit_number, monthly_rent')
            .eq('id', resolvedUnitId)
            .eq('organization_id', auth.organizationId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      resolvedClientId
        ? supabaseAdmin
            .from('clients')
            .select('full_name, email, phone')
            .eq('id', resolvedClientId)
            .eq('organization_id', auth.organizationId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const currency = (org?.currency as string | undefined) ?? 'PHP';
    const rawRent =
      leaseRow?.monthly_rent ?? unitRes.data?.monthly_rent ?? propRes.data?.price;
    const rawDeposit = leaseRow?.security_deposit;
    const formatMoney = (n: unknown) => {
      if (n === null || n === undefined || n === '') return null;
      const parsed = Number(n);
      return Number.isFinite(parsed) ? `${currency} ${parsed.toLocaleString()}` : null;
    };

    const merged = renderMergeTokens(template.body, {
      organization_name: org?.name ?? 'EstateOS Portfolio',
      client_name: clientRes.data?.full_name ?? 'Valued Resident',
      client_email: clientRes.data?.email ?? '',
      client_phone: decryptField(clientRes.data?.phone as string | null) ?? '',
      property_title: propRes.data?.title ?? 'Portfolio Property',
      property_address: propRes.data
        ? `${propRes.data.address_line1}, ${propRes.data.city}`
        : '',
      unit_number: unitRes.data?.unit_number ?? 'Standalone / Primary',
      monthly_rent: formatMoney(rawRent),
      security_deposit: formatMoney(rawDeposit),
      start_date: (leaseRow?.start_date as string | undefined) ?? new Date().toISOString().slice(0, 10),
      end_date: (leaseRow?.end_date as string | undefined) ?? '12 months from commencement',
    });

    const resolvedTitle =
      body.title ??
      `${template.title}${propRes.data?.title ? ` — ${propRes.data.title}` : ''}`;

    if (!body.save_as_draft) {
      res.json({
        success: true,
        data: {
          title: resolvedTitle,
          category: template.category,
          content_markdown: merged,
        },
      });
      return;
    }

    const linkedType = body.lease_id
      ? 'lease'
      : resolvedClientId
        ? 'client'
        : resolvedPropertyId
          ? 'property'
          : 'organization';
    const linkedId =
      body.lease_id ?? resolvedClientId ?? resolvedPropertyId ?? auth.organizationId;

    const { data: created, error } = await supabaseAdmin
      .from('documents')
      .insert({
        organization_id: auth.organizationId,
        title: resolvedTitle,
        category: template.category,
        linked_type: linkedType,
        linked_id: linkedId,
        content_markdown: merged,
        status: 'draft',
        version: 1,
        updated_by: auth.userId,
      })
      .select('*')
      .single();

    if (error) throw new BadRequestError(error.message);
    res.status(201).json({ success: true, data: created });
  }),
);

documentsRouter.post(
  '/',
  requireRoles('owner', 'manager', 'agent'),
  validate(createDocumentSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const body = req.body as z.infer<typeof createDocumentSchema>;

    const { data, error } = await client
      .from('documents')
      .insert({
        ...body,
        organization_id: auth.organizationId,
        updated_by: auth.userId,
      })
      .select('*')
      .single();

    if (error) throw new BadRequestError(error.message);
    res.status(201).json({ success: true, data });
  }),
);

documentsRouter.patch(
  '/:id',
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(updateDocumentSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const docId = String(req.params.id);
    const body = req.body as z.infer<typeof updateDocumentSchema>;

    const { data: existing } = await client
      .from('documents')
      .select('version')
      .eq('id', docId)
      .eq('organization_id', auth.organizationId)
      .maybeSingle();

    if (!existing) throw new NotFoundError('Document not found');

    const { data, error } = await client
      .from('documents')
      .update({
        ...body,
        version: Number(existing.version ?? 1) + 1,
        updated_by: auth.userId,
      })
      .eq('id', docId)
      .eq('organization_id', auth.organizationId)
      .select('*')
      .single();

    if (error) throw new BadRequestError(error.message);
    res.json({ success: true, data });
  }),
);

documentsRouter.post(
  '/:id/sign',
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(signDocumentSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const docId = String(req.params.id);
    const body = req.body as z.infer<typeof signDocumentSchema>;

    const userClient = createSupabaseUserClient(auth.accessToken);
    const { data: doc, error: findErr } = await userClient
      .from('documents')
      .select('*')
      .eq('id', docId)
      .eq('organization_id', auth.organizationId)
      .maybeSingle();

    if (findErr) throw new BadRequestError(findErr.message);
    if (!doc) throw new NotFoundError('Document not found');

    let storagePath: string | null = doc.storage_path ?? null;
    const pngMatch = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(body.signature_data_url);
    if (pngMatch && pngMatch[1]) {
      const path = `${auth.organizationId}/documents/${docId}-signature-v${Number(doc.version ?? 1) + 1}.png`;
      const buffer = Buffer.from(pngMatch[1], 'base64');
      const { error: uploadErr } = await supabaseAdmin.storage
        .from('lease-docs')
        .upload(path, buffer, {
          contentType: 'image/png',
          upsert: true,
        });
      if (!uploadErr) {
        storagePath = path;
      }
    }

    const signedAt = new Date().toISOString();
    const { data: updated, error: updateErr } = await supabaseAdmin
      .from('documents')
      .update({
        status: 'signed',
        signed_by: body.signed_by,
        signed_at: signedAt,
        signature_data_url: body.signature_data_url,
        storage_path: storagePath,
        version: Number(doc.version ?? 1) + 1,
        updated_by: auth.userId,
      })
      .eq('id', docId)
      .eq('organization_id', auth.organizationId)
      .select('*')
      .single();

    if (updateErr) throw new BadRequestError(updateErr.message);

    await createInAppNotification({
      organizationId: auth.organizationId,
      title: 'Document Signed In-App',
      message: `"${doc.title}" was signed by ${body.signed_by}.`,
      linkPath: '/dashboard/documents',
    });

    res.json({ success: true, data: updated });
  }),
);

documentsRouter.delete(
  '/:id',
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const { error, count } = await supabaseAdmin
      .from('documents')
      .delete({ count: 'exact' })
      .eq('id', String(req.params.id))
      .eq('organization_id', auth.organizationId);

    if (error) throw new BadRequestError(error.message);
    if (!count) throw new NotFoundError('Document not found');
    res.json({ success: true, data: { deleted: true } });
  }),
);
