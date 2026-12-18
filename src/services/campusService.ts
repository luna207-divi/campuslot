import { getSupabaseClient } from './supabaseClient';
import { Booking, Resource } from '@/types';
import { CreateBookingPayload } from '@/context/CampusContext';

/**
 * Production Supabase Service Layer
 * Automatically used when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured.
 */

export async function fetchSupabaseResources(): Promise<Resource[] | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;

  const { data, error } = await sb
    .from('resources')
    .select(
      `
      *,
      resource_images (image_url, is_primary, sort_order),
      resource_equipment (quantity, equipment (slug, name, icon_name))
    `
    )
    .order('code');

  if (error || !data) return null;

  return data.map((row: Record<string, unknown>) => {
    const imgs = ((row.resource_images as Array<{ image_url: string; sort_order: number }>) || [])
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => i.image_url);

    const eqs = (
      (row.resource_equipment as Array<{
        quantity: number;
        equipment: { slug: string; name: string; icon_name: string };
      }>) || []
    )
      .filter((e) => e.equipment)
      .map((e) => ({
        slug: e.equipment.slug,
        name: e.equipment.name,
        iconName: e.equipment.icon_name,
        quantity: e.quantity,
      }));

    return {
      id: String(row.id),
      code: String(row.code),
      name: String(row.name),
      category: row.category as Resource['category'],
      description: String(row.description),
      building: String(row.building),
      floor: String(row.floor),
      roomNumber: String(row.room_number),
      capacity: Number(row.capacity),
      departmentName: String(row.department_name),
      coordinatorName: String(row.coordinator_name),
      coordinatorEmail: String(row.coordinator_email),
      openTime: String(row.open_time).slice(0, 5),
      closeTime: String(row.close_time).slice(0, 5),
      slotDurationMinutes: Number(row.slot_duration_minutes || 30),
      images: imgs.length > 0 ? imgs : ['/images/classroom.jpg'],
      equipment: eqs,
      facilities: (row.facilities as string[]) || [],
      guidelines: (row.guidelines as string[]) || [],
      isArchived: Boolean(row.is_archived),
      underMaintenance: Boolean(row.under_maintenance),
    };
  });
}

export async function createSupabaseBookingRPC(
  payload: CreateBookingPayload
): Promise<{ data?: Booking; error?: string }> {
  const sb = getSupabaseClient();
  if (!sb) return { error: 'Supabase not configured' };

  const { data, error } = await sb.rpc('create_booking_with_conflict_check', {
    p_resource_id: payload.resourceId,
    p_booking_date: payload.bookingDate,
    p_start_time: payload.startTime,
    p_end_time: payload.endTime,
    p_participants: payload.participants,
    p_purpose: payload.purpose,
    p_event_name: payload.eventName,
    p_faculty_coordinator: payload.facultyCoordinator || null,
    p_additional_equipment: payload.additionalEquipment,
    p_special_requirements: payload.specialRequirements || null,
  });

  if (error) return { error: error.message };
  return { data: data as Booking };
}

export async function uploadResourceImageToStorage(file: File): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;

  const ext = file.name.split('.').pop() || 'jpg';
  const filePath = `resources/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;

  const { error } = await sb.storage.from('resource-images').upload(filePath, file, {
    upsert: false,
  });
  if (error) return null;

  const { data } = sb.storage.from('resource-images').getPublicUrl(filePath);
  return data?.publicUrl || null;
}

export function subscribeToRealtimeBookings(onChange: () => void): () => void {
  const sb = getSupabaseClient();
  if (!sb) return () => {};

  const channel = sb
    .channel('campusslot-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, onChange)
    .subscribe();

  return () => {
    sb.removeChannel(channel);
  };
}
