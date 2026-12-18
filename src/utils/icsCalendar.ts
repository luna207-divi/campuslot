import { Booking, Resource } from '@/types';

/**
 * Generates and downloads an .ics calendar event for Google/Apple/Outlook calendars.
 */
export function downloadICSFile(booking: Booking, resource?: Resource) {
  const dateCompact = booking.bookingDate.replace(/-/g, '');
  const startCompact = booking.startTime.replace(':', '') + '00';
  const endCompact = booking.endTime.replace(':', '') + '00';
  const location = resource
    ? `${resource.name}, ${resource.building} (${resource.floor}), KSIT Bengaluru`
    : 'KSIT Campus, Bengaluru';

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CampusSlot//KSIT Bengaluru//EN',
    'BEGIN:VEVENT',
    `UID:${booking.id}@campusslot.ksit.edu.in`,
    `DTSTAMP:${dateCompact}T${startCompact}`,
    `DTSTART;TZID=Asia/Kolkata:${dateCompact}T${startCompact}`,
    `DTEND;TZID=Asia/Kolkata:${dateCompact}T${endCompact}`,
    `SUMMARY:${booking.eventName} (${booking.bookingCode})`,
    `DESCRIPTION:Resource: ${resource?.name ?? booking.resourceId}\\nPurpose: ${booking.purpose}\\nParticipants: ${booking.participants}`,
    `LOCATION:${location}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${booking.bookingCode}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
