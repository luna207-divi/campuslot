export type UserRole = 'student' | 'faculty' | 'admin';

export type BookingStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'completed'
  | 'cancelled'
  | 'expired';

export type ResourceCategory =
  | 'Computer Laboratories'
  | 'Electronics Laboratories'
  | 'Classrooms'
  | 'Seminar Halls'
  | 'Auditorium'
  | 'Conference Rooms'
  | 'Library Discussion Rooms'
  | 'Sports Facilities'
  | 'Projectors and Equipment'
  | 'Innovation and Project Labs';

export interface Profile {
  id: string;
  fullName: string;
  email: string;
  identifier: string; // USN or Employee ID
  role: UserRole;
  departmentName: string;
  semester?: number | null;
  avatarUrl?: string;
  phone?: string;
  isActive: boolean;
  createdAt: string;
}

export interface EquipmentItem {
  slug: string;
  name: string;
  iconName: string;
  quantity: number;
}

export interface Resource {
  id: string;
  code: string;
  name: string;
  category: ResourceCategory;
  description: string;
  building: string;
  floor: string;
  roomNumber: string;
  capacity: number;
  departmentName: string;
  coordinatorName: string;
  coordinatorEmail: string;
  openTime: string; // "08:00"
  closeTime: string; // "18:00"
  slotDurationMinutes: number;
  images: string[];
  equipment: EquipmentItem[];
  facilities: string[];
  guidelines: string[];
  isArchived: boolean;
  underMaintenance: boolean;
}

export type BookingPurpose =
  | 'Academic Session'
  | 'Project Work'
  | 'Club Activity'
  | 'Workshop'
  | 'Seminar'
  | 'Meeting'
  | 'Practice Session'
  | 'Other';

export interface BookingHistoryEntry {
  id: string;
  previousStatus: BookingStatus | null;
  newStatus: BookingStatus;
  changedByName: string;
  note?: string;
  createdAt: string;
}

export interface Booking {
  id: string;
  bookingCode: string; // e.g., CS-2026-001
  resourceId: string;
  userId: string;
  userName: string;
  userIdentifier: string;
  departmentName: string;
  bookingDate: string; // YYYY-MM-DD (IST)
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  participants: number;
  purpose: BookingPurpose;
  eventName: string;
  facultyCoordinator?: string;
  additionalEquipment: string[];
  specialRequirements?: string;
  agreedGuidelines: boolean;
  status: BookingStatus;
  rejectionReason?: string;
  suggestedAlternative?: string;
  isRecurring?: boolean;
  recurrenceRule?: string;
  verificationToken?: string;
  history: BookingHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface MaintenanceBlock {
  id: string;
  resourceId: string;
  title: string;
  reason: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  isActive: boolean;
  createdAt: string;
}

export interface TimetableBlock {
  id: string;
  resourceId: string;
  title: string;
  courseCode: string;
  facultyName: string;
  departmentName: string;
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  semester?: number;
  isActive: boolean;
}

export type NotificationType =
  | 'booking_submitted'
  | 'booking_approved'
  | 'booking_rejected'
  | 'booking_cancelled'
  | 'booking_rescheduled'
  | 'booking_reminder'
  | 'resource_maintenance'
  | 'alternative_suggested';

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  relatedBookingId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface ConflictAlternativeSlot {
  date: string;
  startTime: string;
  endTime: string;
  label: string;
}

export interface ConflictAnalysis {
  hasConflict: boolean;
  reason?: string;
  conflictType?: 'overlap' | 'maintenance' | 'timetable' | 'past' | 'hours' | 'capacity' | 'invalid_time' | 'duplicate';
  nextAvailableSlots: ConflictAlternativeSlot[];
  similarResources: Resource[];
  alternativeDates: string[];
}

export interface SmartFindQuery {
  participants: number;
  date: string;
  startTime: string;
  endTime: string;
  requiredEquipment: string[];
  category?: ResourceCategory | '';
  building?: string;
  rawText?: string;
}

export interface SmartFindResult {
  resource: Resource;
  score: number;
  matchLabel: string;
  explanation: string;
  isAvailable: boolean;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'warning' | 'info';
}

export type LiveStatus =
  | 'available_now'
  | 'occupied'
  | 'available_soon'
  | 'maintenance'
  | 'pending_approval';
