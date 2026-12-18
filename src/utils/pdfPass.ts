import { jsPDF } from 'jspdf';
import { Booking, Resource } from '@/types';
import { formatDisplayDate, formatTimeRange, getDurationLabel } from './time';

/**
 * Generates and downloads a formatted PDF Booking Confirmation Pass
 * including verification URL and campus booking details.
 */
export function downloadBookingPassPDF(booking: Booking, resource?: Resource) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  // Header band
  doc.setFillColor(79, 70, 229); // Indigo #4F46E5
  doc.rect(0, 0, 210, 38, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('CampusSlot — Digital Booking Pass', 16, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('K.S. Institute of Technology (KSIT), Bengaluru', 16, 25);
  doc.text(`Booking Reference: ${booking.bookingCode}`, 16, 32);

  // Status badge
  doc.setFillColor(22, 163, 74); // Green #16A34A
  doc.roundedRect(154, 13, 40, 10, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(booking.status.toUpperCase(), 174, 19.5, { align: 'center' });

  // Main Card Container
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(14, 48, 182, 145, 3, 3, 'FD');

  let y = 62;
  const writeRow = (label: string, value: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text(label, 22, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor(17, 24, 39);
    doc.text(value, 74, y, { maxWidth: 112 });
    y += 11;
  };

  writeRow('Resource', resource ? `${resource.name} (${resource.code})` : booking.resourceId);
  writeRow(
    'Location',
    resource ? `${resource.building}, ${resource.floor} • Room ${resource.roomNumber}` : 'KSIT Campus'
  );
  writeRow('Event / Activity', booking.eventName);
  writeRow('Purpose', booking.purpose);
  writeRow('Date (IST)', formatDisplayDate(booking.bookingDate));
  writeRow(
    'Time Window',
    `${formatTimeRange(booking.startTime, booking.endTime)} (${getDurationLabel(
      booking.startTime,
      booking.endTime
    )})`
  );
  writeRow('Participants', `${booking.participants} people`);
  writeRow('Reserved By', `${booking.userName} (${booking.userIdentifier})`);
  writeRow('Department', booking.departmentName);
  if (booking.facultyCoordinator) {
    writeRow('Faculty Coordinator', booking.facultyCoordinator);
  }
  writeRow('Verification Token', booking.verificationToken || 'Issued upon approval');

  // Footer instructions
  doc.setDrawColor(226, 232, 240);
  doc.line(22, 172, 188, 172);
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Present this digital pass or scan the QR code at the campus facility desk for verification.',
    22,
    180
  );
  doc.text(
    'Verification Portal: /verify/' + (booking.verificationToken || booking.bookingCode),
    22,
    186
  );

  doc.save(`${booking.bookingCode}-CampusSlot-Pass.pdf`);
}
