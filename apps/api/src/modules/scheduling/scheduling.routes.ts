import { Router } from 'express';
import {
  createAppointmentSchema,
  publicBookAppointmentSchema,
  updateAppointmentSchema,
  upsertAvailabilitySchema,
  uuidSchema,
} from '@real-estate/shared';
import { z } from 'zod';
import { asyncHandler } from '../../common/asyncHandler.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../common/errors.js';
import { createSupabaseUserClient, supabaseAdmin } from '../../config/supabase.js';
import { encryptField } from '../../lib/crypto.js';
import { sendMail } from '../../lib/mailer.js';
import { authenticate } from '../../middleware/auth.js';
import { publicInquiryRateLimiter } from '../../middleware/rateLimiters.js';
import { requireAuthContext, requireRoles } from '../../middleware/rbac.js';
import { validate } from '../../middleware/validate.js';
import { createInAppNotification } from '../notifications/notifications.routes.js';

export const schedulingRouter = Router();

/**
 * Public slot lookup: GET /api/appointments/slots?propertyId=...&date=YYYY-MM-DD
 */
schedulingRouter.get(
  '/slots',
  validate(
    z.object({
      propertyId: uuidSchema,
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format'),
    }),
    'query',
  ),
  asyncHandler(async (req, res) => {
    const propertyId = String(req.query.propertyId);
    const dateStr = String(req.query.date);

    const { data: prop } = await supabaseAdmin
      .from('properties')
      .select('id, organization_id, status')
      .eq('id', propertyId)
      .maybeSingle();

    if (!prop || prop.status !== 'published') {
      throw new NotFoundError('Published property not found');
    }

    const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
    const dayEnd = new Date(`${dateStr}T23:59:59.999Z`);
    const dayOfWeek = dayStart.getUTCDay();

    const { data: availabilityRows } = await supabaseAdmin
      .from('agent_availability')
      .select('agent_id, start_time, end_time, is_active')
      .eq('organization_id', prop.organization_id)
      .eq('day_of_week', dayOfWeek)
      .eq('is_active', true);

    const { data: existingAppts } = await supabaseAdmin
      .from('appointments')
      .select('agent_id, start_at, end_at, status')
      .eq('organization_id', prop.organization_id)
      .in('status', ['scheduled', 'confirmed'])
      .gte('start_at', dayStart.toISOString())
      .lte('start_at', dayEnd.toISOString());

    const windows =
      availabilityRows && availabilityRows.length > 0
        ? availabilityRows
        : dayOfWeek !== 0
          ? [{ agent_id: null, start_time: '09:00:00', end_time: '17:00:00', is_active: true }]
          : [];

    const slotMap = new Map<string, { start_at: string; end_at: string; label: string; agent_id: string | null }>();

    for (const win of windows) {
      const startHour = Number(String(win.start_time).slice(0, 2));
      const endHour = Number(String(win.end_time).slice(0, 2));
      for (let h = startHour; h < endHour; h++) {
        const startAt = `${dateStr}T${String(h).padStart(2, '0')}:00:00.000Z`;
        const endAt = `${dateStr}T${String(h + 1).padStart(2, '0')}:00:00.000Z`;
        const conflict = (existingAppts ?? []).some((appt) => {
          if (win.agent_id && appt.agent_id && appt.agent_id !== win.agent_id) {
            return false;
          }
          return appt.start_at < endAt && appt.end_at > startAt;
        });

        if (!conflict && !slotMap.has(startAt)) {
          const hour12 = h % 12 === 0 ? 12 : h % 12;
          const ampm = h < 12 ? 'AM' : 'PM';
          slotMap.set(startAt, {
            start_at: startAt,
            end_at: endAt,
            label: `${hour12}:00 ${ampm} – ${h + 1 === 12 ? 12 : (h + 1) % 12}:00 ${h + 1 < 12 ? 'AM' : 'PM'}`,
            agent_id: win.agent_id,
          });
        }
      }
    }

    const slots = Array.from(slotMap.values()).sort((a, b) =>
      a.start_at.localeCompare(b.start_at),
    );

    res.json({ success: true, data: slots });
  }),
);

/**
 * Public self-booking: POST /api/appointments/public
 */
schedulingRouter.post(
  '/public',
  publicInquiryRateLimiter,
  validate(publicBookAppointmentSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof publicBookAppointmentSchema>;

    const { data: property } = await supabaseAdmin
      .from('properties')
      .select('id, organization_id, title, slug, city, status')
      .eq('id', body.property_id)
      .maybeSingle();

    if (!property || property.status !== 'published') {
      throw new NotFoundError('Published property not found');
    }

    const startDate = new Date(body.start_at);
    if (Number.isNaN(startDate.getTime())) {
      throw new BadRequestError('Invalid appointment start time');
    }
    const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);

    // Pick available staff agent
    const { data: staff } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email')
      .eq('organization_id', property.organization_id)
      .eq('is_active', true)
      .in('role', ['agent', 'manager', 'owner'])
      .order('created_at', { ascending: true });

    const assignedAgent = staff?.[0] ?? null;

    // Prevent exact slot conflict
    const { data: overlapping } = await supabaseAdmin
      .from('appointments')
      .select('id')
      .eq('organization_id', property.organization_id)
      .eq('property_id', property.id)
      .in('status', ['scheduled', 'confirmed'])
      .lt('start_at', endDate.toISOString())
      .gt('end_at', startDate.toISOString())
      .limit(1);

    if (overlapping && overlapping.length > 0) {
      throw new ConflictError('That viewing slot was just booked. Please pick another time.');
    }

    // Match or create CRM client
    const { data: existingClient } = await supabaseAdmin
      .from('clients')
      .select('id')
      .eq('organization_id', property.organization_id)
      .ilike('email', body.email)
      .maybeSingle();

    let clientId = existingClient?.id as string | undefined;
    if (!clientId) {
      const { data: insertedClient, error: clientErr } = await supabaseAdmin
        .from('clients')
        .insert({
          organization_id: property.organization_id,
          assigned_agent_id: assignedAgent?.id ?? null,
          full_name: body.name,
          email: body.email,
          phone: body.phone ? encryptField(body.phone) : null,
          client_type: 'prospect',
          tags: ['viewing-booked', property.city.toLowerCase()],
          preferred_location: property.city,
          source: 'scheduler',
          lead_score: 40,
          notes: encryptField(body.notes ?? `Booked viewing for ${property.title}`),
        })
        .select('id')
        .single();

      if (clientErr) throw new BadRequestError(clientErr.message);
      clientId = insertedClient.id as string;
    }

    const { data: appointment, error: apptErr } = await supabaseAdmin
      .from('appointments')
      .insert({
        organization_id: property.organization_id,
        property_id: property.id,
        unit_id: body.unit_id ?? null,
        agent_id: assignedAgent?.id ?? null,
        client_id: clientId,
        title: `Viewing: ${property.title} — ${body.name}`,
        start_at: startDate.toISOString(),
        end_at: endDate.toISOString(),
        status: 'confirmed',
        notes: body.notes ?? null,
      })
      .select('*, properties:property_id(id, title, slug), clients:client_id(id, full_name, email)')
      .single();

    if (apptErr) throw new BadRequestError(apptErr.message);

    const confirmationText = `Hi ${body.name}, your in-person viewing for ${property.title} (${property.city}) is confirmed for ${startDate.toUTCString()}. View details anytime at /properties/${property.slug}.`;

    await supabaseAdmin.from('message_logs').insert({
      organization_id: property.organization_id,
      client_id: clientId,
      channel: 'email',
      direction: 'outbound',
      subject: `Viewing Confirmed: ${property.title}`,
      body: confirmationText,
      status: 'sent',
    });

    await sendMail({
      to: body.email,
      subject: `Viewing Confirmed: ${property.title}`,
      text: confirmationText,
    });

    await createInAppNotification({
      organizationId: property.organization_id,
      userId: assignedAgent?.id ?? null,
      title: 'New Viewing Booked',
      message: `${body.name} scheduled a viewing for ${property.title}.`,
      linkPath: '/dashboard/calendar',
    });

    res.status(201).json({ success: true, data: appointment });
  }),
);

// Authenticated Dashboard Calendar & Availability
schedulingRouter.use(authenticate);

schedulingRouter.get(
  '/availability',
  requireRoles('owner', 'manager', 'agent'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const agentId = req.query.agent_id ? String(req.query.agent_id) : undefined;
    let q = supabaseAdmin
      .from('agent_availability')
      .select('*')
      .eq('organization_id', auth.organizationId)
      .order('day_of_week', { ascending: true });

    if (agentId) q = q.eq('agent_id', agentId);

    const { data, error } = await q;
    if (error) throw new BadRequestError(error.message);
    res.json({ success: true, data: data ?? [] });
  }),
);

schedulingRouter.put(
  '/availability',
  requireRoles('owner', 'manager', 'agent'),
  validate(upsertAvailabilitySchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const body = req.body as z.infer<typeof upsertAvailabilitySchema>;
    const targetAgentId = body.agent_id ?? auth.userId;

    const rows = body.slots.map((s) => ({
      organization_id: auth.organizationId,
      agent_id: targetAgentId,
      day_of_week: s.day_of_week,
      start_time: s.start_time.length === 5 ? `${s.start_time}:00` : s.start_time,
      end_time: s.end_time.length === 5 ? `${s.end_time}:00` : s.end_time,
      is_active: s.is_active,
    }));

    const { data, error } = await supabaseAdmin
      .from('agent_availability')
      .upsert(rows, { onConflict: 'agent_id,day_of_week' })
      .select('*');

    if (error) throw new BadRequestError(error.message);
    res.json({ success: true, data: data ?? [] });
  }),
);

schedulingRouter.get(
  '/',
  requireRoles('owner', 'manager', 'agent'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const { data, error } = await client
      .from('appointments')
      .select('*, properties:property_id(id, title, slug), units:unit_id(id, unit_number), clients:client_id(id, full_name, email)')
      .eq('organization_id', auth.organizationId)
      .order('start_at', { ascending: true });

    if (error) throw new BadRequestError(error.message);
    res.json({ success: true, data: data ?? [], meta: { total: data?.length ?? 0 } });
  }),
);

schedulingRouter.post(
  '/',
  requireRoles('owner', 'manager', 'agent'),
  validate(createAppointmentSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const body = req.body as z.infer<typeof createAppointmentSchema>;

    const { data, error } = await client
      .from('appointments')
      .insert({
        ...body,
        organization_id: auth.organizationId,
        agent_id: body.agent_id ?? auth.userId,
      })
      .select('*, properties:property_id(id, title, slug), units:unit_id(id, unit_number), clients:client_id(id, full_name, email)')
      .single();

    if (error) throw new BadRequestError(error.message);
    res.status(201).json({ success: true, data });
  }),
);

schedulingRouter.patch(
  '/:id',
  requireRoles('owner', 'manager', 'agent'),
  validate(z.object({ id: uuidSchema }), 'params'),
  validate(updateAppointmentSchema),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const client = createSupabaseUserClient(auth.accessToken);
    const body = req.body as z.infer<typeof updateAppointmentSchema>;

    const { data, error } = await client
      .from('appointments')
      .update(body)
      .eq('id', String(req.params.id))
      .eq('organization_id', auth.organizationId)
      .select('*, properties:property_id(id, title, slug), units:unit_id(id, unit_number), clients:client_id(id, full_name, email)')
      .maybeSingle();

    if (error) throw new BadRequestError(error.message);
    if (!data) throw new NotFoundError('Appointment not found');
    res.json({ success: true, data });
  }),
);

schedulingRouter.delete(
  '/:id',
  requireRoles('owner', 'manager'),
  validate(z.object({ id: uuidSchema }), 'params'),
  asyncHandler(async (req, res) => {
    const auth = requireAuthContext(req);
    const { error, count } = await supabaseAdmin
      .from('appointments')
      .delete({ count: 'exact' })
      .eq('id', String(req.params.id))
      .eq('organization_id', auth.organizationId);

    if (error) throw new BadRequestError(error.message);
    if (!count) throw new NotFoundError('Appointment not found');
    res.json({ success: true, data: { deleted: true } });
  }),
);
