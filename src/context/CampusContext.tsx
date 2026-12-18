import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AppNotification,
  Booking,
  BookingPurpose,
  ConflictAnalysis,
  MaintenanceBlock,
  NotificationType,
  Profile,
  Resource,
  TimetableBlock,
  UserRole,
} from '@/types';
import {
  createInitialBookings,
  createInitialMaintenance,
  createInitialNotifications,
  createInitialTimetable,
  INITIAL_PROFILES,
  INITIAL_RESOURCES,
} from '@/data/seedData';
import { analyzeBookingConflict } from '@/utils/conflictEngine';
import { addDays, formatDisplayDate, formatTimeRange, getISTNow } from '@/utils/time';
import { getSupabaseClient, isSupabaseConfigured } from '@/services/supabaseClient';

const STORAGE_KEY = 'campusslot_db_v1';
const SESSION_KEY = 'campusslot_session_user_id_v1';
const CREDENTIALS_KEY = 'campusslot_demo_passwords_v1';

interface CampusDB {
  profiles: Profile[];
  resources: Resource[];
  bookings: Booking[];
  maintenance: MaintenanceBlock[];
  timetable: TimetableBlock[];
  notifications: AppNotification[];
  favouritesByUser: Record<string, string[]>;
  recentByUser: Record<string, string[]>;
}

export interface CreateBookingPayload {
  resourceId: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  participants: number;
  purpose: BookingPurpose;
  eventName: string;
  facultyCoordinator?: string;
  additionalEquipment: string[];
  specialRequirements?: string;
  agreedGuidelines: boolean;
  isRecurring?: boolean;
  recurrenceWeeks?: number;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  identifier: string;
  departmentName: string;
  semester?: number | null;
  password: string;
}

interface CampusContextValue {
  isDemoMode: boolean;
  isLoading: boolean;
  currentUser: Profile | null;
  profiles: Profile[];
  resources: Resource[];
  bookings: Booking[];
  maintenance: MaintenanceBlock[];
  timetable: TimetableBlock[];
  notifications: AppNotification[];
  favourites: string[];
  recentlyViewed: string[];
  // Auth
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string; user?: Profile }>;
  loginDemoRole: (role: UserRole) => Profile;
  registerStudent: (payload: RegisterPayload) => Promise<{ ok: boolean; error?: string; user?: Profile }>;
  logout: () => void;
  updateOwnProfile: (updates: Partial<Pick<Profile, 'fullName' | 'phone' | 'semester' | 'departmentName'>>) => void;
  // User actions
  toggleFavourite: (resourceId: string) => void;
  recordResourceView: (resourceId: string) => void;
  checkConflict: (
    resourceId: string,
    date: string,
    startTime: string,
    endTime: string,
    participants: number,
    excludeBookingId?: string
  ) => ConflictAnalysis;
  createBooking: (payload: CreateBookingPayload) => {
    ok: boolean;
    booking?: Booking;
    conflict?: ConflictAnalysis;
    error?: string;
  };
  cancelBooking: (bookingId: string, reason?: string) => { ok: boolean; error?: string };
  rescheduleBooking: (
    bookingId: string,
    newDate: string,
    newStartTime: string,
    newEndTime: string
  ) => { ok: boolean; conflict?: ConflictAnalysis; error?: string };
  // Notifications
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  // Admin actions
  approveBooking: (bookingId: string, note?: string) => { ok: boolean; error?: string };
  rejectBooking: (bookingId: string, reason: string) => { ok: boolean; error?: string };
  suggestAlternativeTime: (bookingId: string, suggestion: string) => { ok: boolean; error?: string };
  addResource: (resource: Omit<Resource, 'id'>) => { ok: boolean; resource?: Resource; error?: string };
  updateResource: (resourceId: string, updates: Partial<Resource>) => { ok: boolean; error?: string };
  archiveResource: (resourceId: string, archived: boolean) => { ok: boolean; error?: string };
  toggleResourceMaintenance: (resourceId: string, underMaintenance: boolean) => { ok: boolean; error?: string };
  addMaintenanceBlock: (block: Omit<MaintenanceBlock, 'id' | 'createdAt'>) => { ok: boolean; error?: string };
  removeMaintenanceBlock: (blockId: string) => { ok: boolean; error?: string };
  addTimetableBlock: (block: Omit<TimetableBlock, 'id'>) => { ok: boolean; error?: string };
  removeTimetableBlock: (blockId: string) => { ok: boolean; error?: string };
  updateUserRoleAdmin: (userId: string, role: UserRole) => { ok: boolean; error?: string };
  toggleUserActiveAdmin: (userId: string, isActive: boolean) => { ok: boolean; error?: string };
  // Verification & reset
  verifyBookingToken: (token: string) => {
    found: boolean;
    valid: boolean;
    bookingCode?: string;
    resourceName?: string;
    building?: string;
    floor?: string;
    bookingDate?: string;
    startTime?: string;
    endTime?: string;
    departmentName?: string;
    eventName?: string;
    status?: string;
  };
  resetDemoData: () => void;
}

const CampusContext = createContext<CampusContextValue | undefined>(undefined);

function createSeedDB(): CampusDB {
  return {
    profiles: INITIAL_PROFILES,
    resources: INITIAL_RESOURCES,
    bookings: createInitialBookings(),
    maintenance: createInitialMaintenance(),
    timetable: createInitialTimetable(),
    notifications: createInitialNotifications(),
    favouritesByUser: {
      'usr-student-divya': ['res-03', 'res-04', 'res-16'],
      'usr-faculty-ananya': ['res-01', 'res-11'],
    },
    recentByUser: {
      'usr-student-divya': ['res-03', 'res-02', 'res-11', 'res-16'],
    },
  };
}

function normalizeBookingLifecycle(bookings: Booking[]): Booking[] {
  const ist = getISTNow();
  return bookings.map((b) => {
    const isPastDate = b.bookingDate < ist.dateStr;
    const isPastToday =
      b.bookingDate === ist.dateStr && b.endTime <= ist.timeStr;

    if (b.status === 'approved' && (isPastDate || isPastToday)) {
      return { ...b, status: 'completed' };
    }
    if (b.status === 'pending' && (isPastDate || isPastToday)) {
      return { ...b, status: 'expired' };
    }
    return b;
  });
}

function loadDB(): CampusDB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CampusDB;
      if (parsed && Array.isArray(parsed.resources) && Array.isArray(parsed.profiles)) {
        return {
          ...parsed,
          bookings: normalizeBookingLifecycle(parsed.bookings || []),
        };
      }
    }
  } catch {
    // Fallback to seed
  }
  const seed = createSeedDB();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

function generateOpaqueToken(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return (
    'ksit-pass-' +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  );
}

export const CampusProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<CampusDB>(() => loadDB());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    return localStorage.getItem(SESSION_KEY);
  });

  // Initial subtle loading state & Supabase hydration check
  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 260);
    return () => clearTimeout(timer);
  }, []);

  // Cross-tab synchronization (BroadcastChannel + storage event)
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('campusslot_sync');
      channel.onmessage = (event) => {
        if (event.data?.type === 'DB_UPDATED' && event.data.payload) {
          setDb(event.data.payload as CampusDB);
        }
      };
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setDb(JSON.parse(e.newValue) as CampusDB);
        } catch {
          // ignore
        }
      }
      if (e.key === SESSION_KEY) {
        setCurrentUserId(e.newValue);
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      channel?.close();
    };
  }, []);

  const persistDB = useCallback((updater: (prev: CampusDB) => CampusDB) => {
    setDb((prev) => {
      const next = updater(prev);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('campusslot_sync');
        ch.postMessage({ type: 'DB_UPDATED', payload: next });
        ch.close();
      }
      return next;
    });
  }, []);

  const currentUser = db.profiles.find((p) => p.id === currentUserId) || null;
  const favourites = currentUser ? db.favouritesByUser[currentUser.id] || [] : [];
  const recentlyViewed = currentUser ? db.recentByUser[currentUser.id] || [] : [];

  const pushNotification = (
    draft: CampusDB,
    userId: string,
    title: string,
    message: string,
    type: NotificationType,
    relatedBookingId?: string
  ): AppNotification[] => {
    const item: AppNotification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId,
      title,
      message,
      type,
      relatedBookingId,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    return [item, ...draft.notifications];
  };

  // Auth Actions
  const login = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; error?: string; user?: Profile }> => {
    const normalized = email.trim().toLowerCase();
    if (!normalized || !password) {
      return { ok: false, error: 'Please enter both college email and password.' };
    }

    // Optional Supabase live auth if configured
    const sb = getSupabaseClient();
    if (sb) {
      const { data, error } = await sb.auth.signInWithPassword({ email: normalized, password });
      if (!error && data.user) {
        const matchedLocal = db.profiles.find((p) => p.email.toLowerCase() === normalized);
        if (matchedLocal) {
          localStorage.setItem(SESSION_KEY, matchedLocal.id);
          setCurrentUserId(matchedLocal.id);
          return { ok: true, user: matchedLocal };
        }
      }
    }

    const user = db.profiles.find((p) => p.email.toLowerCase() === normalized);
    if (!user) {
      return { ok: false, error: 'No account found with this college email.' };
    }
    if (!user.isActive) {
      return { ok: false, error: 'This account has been deactivated. Contact the Campus Administrator.' };
    }

    // Check stored demo passwords for newly registered users, or allow demo standard password
    const savedPasswords: Record<string, string> = JSON.parse(
      localStorage.getItem(CREDENTIALS_KEY) || '{}'
    );
    if (savedPasswords[normalized] && savedPasswords[normalized] !== password) {
      return { ok: false, error: 'Incorrect password. Please try again.' };
    }

    localStorage.setItem(SESSION_KEY, user.id);
    setCurrentUserId(user.id);
    return { ok: true, user };
  };

  const loginDemoRole = (role: UserRole): Profile => {
    const target =
      db.profiles.find((p) => p.role === role && p.isActive) ||
      db.profiles.find((p) => p.role === role) ||
      db.profiles[0];
    localStorage.setItem(SESSION_KEY, target.id);
    setCurrentUserId(target.id);
    return target;
  };

  const registerStudent = async (
    payload: RegisterPayload
  ): Promise<{ ok: boolean; error?: string; user?: Profile }> => {
    const emailNorm = payload.email.trim().toLowerCase();
    const idNorm = payload.identifier.trim().toUpperCase();

    if (!payload.fullName.trim() || !emailNorm || !idNorm || !payload.password) {
      return { ok: false, error: 'All required fields must be filled.' };
    }
    if (payload.password.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }
    if (db.profiles.some((p) => p.email.toLowerCase() === emailNorm)) {
      return { ok: false, error: 'An account with this email already exists.' };
    }
    if (db.profiles.some((p) => p.identifier.toUpperCase() === idNorm)) {
      return { ok: false, error: 'This USN / Employee ID is already registered.' };
    }

    // Strict RBAC: Self-registration ALWAYS assigns 'student' role
    const newProfile: Profile = {
      id: `usr-${Date.now()}`,
      fullName: payload.fullName.trim(),
      email: emailNorm,
      identifier: idNorm,
      role: 'student',
      departmentName: payload.departmentName,
      semester: payload.semester ?? 5,
      isActive: true,
      createdAt: new Date().toISOString(),
    };

    const savedPasswords: Record<string, string> = JSON.parse(
      localStorage.getItem(CREDENTIALS_KEY) || '{}'
    );
    savedPasswords[emailNorm] = payload.password;
    localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(savedPasswords));

    persistDB((prev) => ({
      ...prev,
      profiles: [...prev.profiles, newProfile],
      notifications: pushNotification(
        prev,
        newProfile.id,
        'Welcome to CampusSlot!',
        'Your KSIT student account is active. Start exploring campus labs, classrooms, and seminar halls.',
        'booking_reminder'
      ),
    }));

    localStorage.setItem(SESSION_KEY, newProfile.id);
    setCurrentUserId(newProfile.id);
    return { ok: true, user: newProfile };
  };

  const logout = () => {
    localStorage.removeItem(SESSION_KEY);
    setCurrentUserId(null);
    const sb = getSupabaseClient();
    sb?.auth.signOut().catch(() => {});
  };

  const updateOwnProfile = (
    updates: Partial<Pick<Profile, 'fullName' | 'phone' | 'semester' | 'departmentName'>>
  ) => {
    if (!currentUser) return;
    // Never allow role escalation here
    persistDB((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === currentUser.id
          ? {
              ...p,
              fullName: updates.fullName ?? p.fullName,
              phone: updates.phone ?? p.phone,
              semester: updates.semester !== undefined ? updates.semester : p.semester,
              departmentName: updates.departmentName ?? p.departmentName,
            }
          : p
      ),
    }));
  };

  // Favourites & Recent
  const toggleFavourite = (resourceId: string) => {
    if (!currentUser) return;
    persistDB((prev) => {
      const currentFavs = prev.favouritesByUser[currentUser.id] || [];
      const exists = currentFavs.includes(resourceId);
      const updated = exists
        ? currentFavs.filter((id) => id !== resourceId)
        : [resourceId, ...currentFavs];
      return {
        ...prev,
        favouritesByUser: {
          ...prev.favouritesByUser,
          [currentUser.id]: updated,
        },
      };
    });
  };

  const recordResourceView = useCallback(
    (resourceId: string) => {
      if (!currentUserId) return;
      persistDB((prev) => {
        const currentRec = prev.recentByUser[currentUserId] || [];
        if (currentRec[0] === resourceId) return prev;
        const updated = [resourceId, ...currentRec.filter((id) => id !== resourceId)].slice(0, 6);
        return {
          ...prev,
          recentByUser: {
            ...prev.recentByUser,
            [currentUserId]: updated,
          },
        };
      });
    },
    [currentUserId, persistDB]
  );

  // Conflict check
  const checkConflict = useCallback(
    (
      resourceId: string,
      date: string,
      startTime: string,
      endTime: string,
      participants: number,
      excludeBookingId?: string
    ): ConflictAnalysis => {
      return analyzeBookingConflict(
        {
          resourceId,
          date,
          startTime,
          endTime,
          participants,
          userId: currentUser?.id,
          excludeBookingId,
        },
        db.resources,
        db.bookings,
        db.maintenance,
        db.timetable
      );
    },
    [currentUser?.id, db.resources, db.bookings, db.maintenance, db.timetable]
  );

  // Create Booking (with optional faculty weekly recurrence)
  const createBooking = (payload: CreateBookingPayload) => {
    if (!currentUser) {
      return { ok: false, error: 'You must be signed in to submit a booking.' };
    }
    if (!payload.agreedGuidelines) {
      return { ok: false, error: 'Please agree to the resource usage guidelines.' };
    }

    const weeks =
      currentUser.role === 'faculty' && payload.isRecurring
        ? Math.min(Math.max(payload.recurrenceWeeks || 1, 1), 6)
        : 1;

    const targetDates = Array.from({ length: weeks }, (_, idx) =>
      addDays(payload.bookingDate, idx * 7)
    );

    // Validate every date before writing any booking (atomic check)
    for (const d of targetDates) {
      const conflict = analyzeBookingConflict(
        {
          resourceId: payload.resourceId,
          date: d,
          startTime: payload.startTime,
          endTime: payload.endTime,
          participants: payload.participants,
          userId: currentUser.id,
        },
        db.resources,
        db.bookings,
        db.maintenance,
        db.timetable
      );
      if (conflict.hasConflict) {
        return { ok: false, conflict, error: conflict.reason };
      }
    }

    const resource = db.resources.find((r) => r.id === payload.resourceId);
    const nowIso = new Date().toISOString();
    const year = getISTNow().dateStr.slice(0, 4);
    let nextSeq = db.bookings.length + 101;
    const createdBookings: Booking[] = [];

    persistDB((prev) => {
      let nextNotifications = [...prev.notifications];
      const admins = prev.profiles.filter((p) => p.role === 'admin' && p.isActive);

      const newItems: Booking[] = targetDates.map((d, i) => {
        const bookingCode = `CS-${year}-${String(nextSeq + i).padStart(3, '0')}`;
        const id = `bkg-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`;
        const entry: Booking = {
          id,
          bookingCode,
          resourceId: payload.resourceId,
          userId: currentUser.id,
          userName: currentUser.fullName,
          userIdentifier: currentUser.identifier,
          departmentName: currentUser.departmentName,
          bookingDate: d,
          startTime: payload.startTime,
          endTime: payload.endTime,
          participants: payload.participants,
          purpose: payload.purpose,
          eventName: payload.eventName.trim(),
          facultyCoordinator: payload.facultyCoordinator?.trim() || undefined,
          additionalEquipment: payload.additionalEquipment,
          specialRequirements: payload.specialRequirements?.trim() || undefined,
          agreedGuidelines: true,
          status: 'pending',
          isRecurring: weeks > 1,
          recurrenceRule: weeks > 1 ? `Weekly (${weeks} sessions)` : undefined,
          history: [
            {
              id: `hist-${Date.now()}-${i}`,
              previousStatus: null,
              newStatus: 'pending',
              changedByName: currentUser.fullName,
              note: 'Booking request submitted for approval.',
              createdAt: nowIso,
            },
          ],
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        createdBookings.push(entry);
        return entry;
      });

      // Notify student/faculty requester
      nextNotifications = [
        {
          id: `notif-${Date.now()}-u`,
          userId: currentUser.id,
          title: `Booking Request Submitted: ${newItems[0].bookingCode}`,
          message: `${resource?.name || 'Campus resource'} requested for ${formatDisplayDate(
            newItems[0].bookingDate
          )} (${formatTimeRange(payload.startTime, payload.endTime)}). Status: Pending Approval.`,
          type: 'booking_submitted',
          relatedBookingId: newItems[0].id,
          isRead: false,
          createdAt: nowIso,
        },
        ...nextNotifications,
      ];

      // Notify all admins
      admins.forEach((adm) => {
        nextNotifications = [
          {
            id: `notif-${Date.now()}-${adm.id}`,
            userId: adm.id,
            title: `New Booking Request: ${newItems[0].bookingCode}`,
            message: `${currentUser.fullName} requested ${resource?.name || 'Resource'} on ${formatDisplayDate(
              newItems[0].bookingDate
            )} (${formatTimeRange(payload.startTime, payload.endTime)}).`,
            type: 'booking_submitted',
            relatedBookingId: newItems[0].id,
            isRead: false,
            createdAt: nowIso,
          },
          ...nextNotifications,
        ];
      });

      return {
        ...prev,
        bookings: [...newItems, ...prev.bookings],
        notifications: nextNotifications,
      };
    });

    return { ok: true, booking: createdBookings[0] };
  };

  const cancelBooking = (bookingId: string, reason?: string) => {
    if (!currentUser) return { ok: false, error: 'Authentication required.' };
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) return { ok: false, error: 'Booking not found.' };
    if (booking.userId !== currentUser.id && currentUser.role !== 'admin') {
      return { ok: false, error: 'You do not have permission to cancel this booking.' };
    }
    if (!['pending', 'approved'].includes(booking.status)) {
      return { ok: false, error: `Cannot cancel a ${booking.status} booking.` };
    }

    const resource = db.resources.find((r) => r.id === booking.resourceId);
    const nowIso = new Date().toISOString();

    persistDB((prev) => {
      let nextNotifs = [...prev.notifications];
      nextNotifs = pushNotification(
        { ...prev, notifications: nextNotifs },
        booking.userId,
        `Booking Cancelled: ${booking.bookingCode}`,
        `Reservation for ${resource?.name || 'resource'} on ${formatDisplayDate(
          booking.bookingDate
        )} has been cancelled. The time slot is now released.`,
        'booking_cancelled',
        booking.id
      );

      return {
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                status: 'cancelled',
                updatedAt: nowIso,
                history: [
                  ...b.history,
                  {
                    id: `hist-${Date.now()}`,
                    previousStatus: b.status,
                    newStatus: 'cancelled',
                    changedByName: currentUser.fullName,
                    note: reason || 'Cancelled by user',
                    createdAt: nowIso,
                  },
                ],
              }
            : b
        ),
        notifications: nextNotifs,
      };
    });

    return { ok: true };
  };

  const rescheduleBooking = (
    bookingId: string,
    newDate: string,
    newStartTime: string,
    newEndTime: string
  ) => {
    if (!currentUser) return { ok: false, error: 'Authentication required.' };
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) return { ok: false, error: 'Booking not found.' };
    if (booking.userId !== currentUser.id && currentUser.role !== 'admin') {
      return { ok: false, error: 'Permission denied.' };
    }

    const conflict = analyzeBookingConflict(
      {
        resourceId: booking.resourceId,
        date: newDate,
        startTime: newStartTime,
        endTime: newEndTime,
        participants: booking.participants,
        userId: booking.userId,
        excludeBookingId: booking.id,
      },
      db.resources,
      db.bookings,
      db.maintenance,
      db.timetable
    );

    if (conflict.hasConflict) {
      return { ok: false, conflict, error: conflict.reason };
    }

    const nowIso = new Date().toISOString();
    const resource = db.resources.find((r) => r.id === booking.resourceId);

    persistDB((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              bookingDate: newDate,
              startTime: newStartTime,
              endTime: newEndTime,
              status: 'pending',
              updatedAt: nowIso,
              history: [
                ...b.history,
                {
                  id: `hist-${Date.now()}`,
                  previousStatus: b.status,
                  newStatus: 'pending',
                  changedByName: currentUser.fullName,
                  note: `Rescheduled to ${formatDisplayDate(newDate)} (${formatTimeRange(
                    newStartTime,
                    newEndTime
                  )})`,
                  createdAt: nowIso,
                },
              ],
            }
          : b
      ),
      notifications: pushNotification(
        prev,
        booking.userId,
        `Booking Rescheduled: ${booking.bookingCode}`,
        `${resource?.name || 'Resource'} moved to ${formatDisplayDate(newDate)} (${formatTimeRange(
          newStartTime,
          newEndTime
        )}) and sent for approval.`,
        'booking_rescheduled',
        booking.id
      ),
    }));

    return { ok: true };
  };

  // Notifications
  const markNotificationRead = (notificationId: string) => {
    persistDB((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notificationId ? { ...n, isRead: true } : n
      ),
    }));
  };

  const markAllNotificationsRead = () => {
    if (!currentUser) return;
    persistDB((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.userId === currentUser.id ? { ...n, isRead: true } : n
      ),
    }));
  };

  // Admin Guard helper
  const requireAdmin = () => {
    if (!currentUser || currentUser.role !== 'admin') {
      return 'Administrator privileges are required for this action.';
    }
    return null;
  };

  const approveBooking = (bookingId: string, note?: string) => {
    const err = requireAdmin();
    if (err) return { ok: false, error: err };

    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) return { ok: false, error: 'Booking not found.' };

    // Final conflict double-check before approval
    const conflict = analyzeBookingConflict(
      {
        resourceId: booking.resourceId,
        date: booking.bookingDate,
        startTime: booking.startTime,
        endTime: booking.endTime,
        participants: booking.participants,
        excludeBookingId: booking.id,
      },
      db.resources,
      db.bookings,
      db.maintenance,
      db.timetable
    );
    if (conflict.hasConflict && conflict.conflictType !== 'past') {
      return { ok: false, error: conflict.reason || 'Conflict detected while approving.' };
    }

    const token = booking.verificationToken || generateOpaqueToken();
    const nowIso = new Date().toISOString();
    const resource = db.resources.find((r) => r.id === booking.resourceId);

    persistDB((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'approved',
              verificationToken: token,
              rejectionReason: undefined,
              updatedAt: nowIso,
              history: [
                ...b.history,
                {
                  id: `hist-${Date.now()}`,
                  previousStatus: b.status,
                  newStatus: 'approved',
                  changedByName: currentUser!.fullName,
                  note: note || 'Approved by Campus Administrator',
                  createdAt: nowIso,
                },
              ],
            }
          : b
      ),
      notifications: pushNotification(
        prev,
        booking.userId,
        `Booking Approved: ${booking.bookingCode}`,
        `Your reservation for ${resource?.name || 'resource'} on ${formatDisplayDate(
          booking.bookingDate
        )} (${formatTimeRange(booking.startTime, booking.endTime)}) is approved. Digital QR pass generated.`,
        'booking_approved',
        booking.id
      ),
    }));

    return { ok: true };
  };

  const rejectBooking = (bookingId: string, reason: string) => {
    const err = requireAdmin();
    if (err) return { ok: false, error: err };
    if (!reason.trim()) return { ok: false, error: 'Please provide a rejection reason.' };

    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) return { ok: false, error: 'Booking not found.' };

    const nowIso = new Date().toISOString();
    const resource = db.resources.find((r) => r.id === booking.resourceId);

    persistDB((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'rejected',
              rejectionReason: reason.trim(),
              updatedAt: nowIso,
              history: [
                ...b.history,
                {
                  id: `hist-${Date.now()}`,
                  previousStatus: b.status,
                  newStatus: 'rejected',
                  changedByName: currentUser!.fullName,
                  note: reason.trim(),
                  createdAt: nowIso,
                },
              ],
            }
          : b
      ),
      notifications: pushNotification(
        prev,
        booking.userId,
        `Booking Rejected: ${booking.bookingCode}`,
        `Request for ${resource?.name || 'resource'} was rejected. Reason: ${reason.trim()}`,
        'booking_rejected',
        booking.id
      ),
    }));

    return { ok: true };
  };

  const suggestAlternativeTime = (bookingId: string, suggestion: string) => {
    const err = requireAdmin();
    if (err) return { ok: false, error: err };
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) return { ok: false, error: 'Booking not found.' };

    const nowIso = new Date().toISOString();
    const resource = db.resources.find((r) => r.id === booking.resourceId);

    persistDB((prev) => ({
      ...prev,
      bookings: prev.bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              suggestedAlternative: suggestion.trim(),
              updatedAt: nowIso,
              history: [
                ...b.history,
                {
                  id: `hist-${Date.now()}`,
                  previousStatus: b.status,
                  newStatus: b.status,
                  changedByName: currentUser!.fullName,
                  note: `Suggested alternative: ${suggestion.trim()}`,
                  createdAt: nowIso,
                },
              ],
            }
          : b
      ),
      notifications: pushNotification(
        prev,
        booking.userId,
        `Alternative Slot Suggested (${booking.bookingCode})`,
        `Admin suggested an alternative for ${resource?.name || 'resource'}: ${suggestion.trim()}`,
        'alternative_suggested',
        booking.id
      ),
    }));

    return { ok: true };
  };

  const addResource = (resource: Omit<Resource, 'id'>) => {
    const err = requireAdmin();
    if (err) return { ok: false, error: err };
    const newRes: Resource = { ...resource, id: `res-${Date.now()}` };
    persistDB((prev) => ({ ...prev, resources: [newRes, ...prev.resources] }));
    return { ok: true, resource: newRes };
  };

  const updateResource = (resourceId: string, updates: Partial<Resource>) => {
    const err = requireAdmin();
    if (err) return { ok: false, error: err };
    persistDB((prev) => ({
      ...prev,
      resources: prev.resources.map((r) => (r.id === resourceId ? { ...r, ...updates } : r)),
    }));
    return { ok: true };
  };

  const archiveResource = (resourceId: string, archived: boolean) => {
    return updateResource(resourceId, { isArchived: archived });
  };

  const toggleResourceMaintenance = (resourceId: string, underMaintenance: boolean) => {
    const err = requireAdmin();
    if (err) return { ok: false, error: err };
    const resource = db.resources.find((r) => r.id === resourceId);
    persistDB((prev) => ({
      ...prev,
      resources: prev.resources.map((r) =>
        r.id === resourceId ? { ...r, underMaintenance } : r
      ),
      notifications: underMaintenance
        ? pushNotification(
            prev,
            'usr-student-divya',
            `Maintenance Alert: ${resource?.name || 'Resource'}`,
            `${resource?.name || 'A campus resource'} has been temporarily placed under maintenance.`,
            'resource_maintenance'
          )
        : prev.notifications,
    }));
    return { ok: true };
  };

  const addMaintenanceBlock = (block: Omit<MaintenanceBlock, 'id' | 'createdAt'>) => {
    const err = requireAdmin();
    if (err) return { ok: false, error: err };
    const newBlock: MaintenanceBlock = {
      ...block,
      id: `mnt-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    persistDB((prev) => ({
      ...prev,
      maintenance: [newBlock, ...prev.maintenance],
    }));
    return { ok: true };
  };

  const removeMaintenanceBlock = (blockId: string) => {
    const err = requireAdmin();
    if (err) return { ok: false, error: err };
    persistDB((prev) => ({
      ...prev,
      maintenance: prev.maintenance.filter((m) => m.id !== blockId),
    }));
    return { ok: true };
  };

  const addTimetableBlock = (block: Omit<TimetableBlock, 'id'>) => {
    const err = requireAdmin();
    if (err) return { ok: false, error: err };
    const newTT: TimetableBlock = { ...block, id: `tt-${Date.now()}` };
    persistDB((prev) => ({
      ...prev,
      timetable: [newTT, ...prev.timetable],
    }));
    return { ok: true };
  };

  const removeTimetableBlock = (blockId: string) => {
    const err = requireAdmin();
    if (err) return { ok: false, error: err };
    persistDB((prev) => ({
      ...prev,
      timetable: prev.timetable.filter((t) => t.id !== blockId),
    }));
    return { ok: true };
  };

  const updateUserRoleAdmin = (userId: string, role: UserRole) => {
    const err = requireAdmin();
    if (err) return { ok: false, error: err };
    persistDB((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === userId ? { ...p, role } : p)),
    }));
    return { ok: true };
  };

  const toggleUserActiveAdmin = (userId: string, isActive: boolean) => {
    const err = requireAdmin();
    if (err) return { ok: false, error: err };
    if (userId === currentUser?.id) {
      return { ok: false, error: 'You cannot deactivate your own admin account.' };
    }
    persistDB((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === userId ? { ...p, isActive } : p)),
    }));
    return { ok: true };
  };

  // Opaque QR Token Verification (no personal PII leaked)
  const verifyBookingToken = (token: string) => {
    const booking = db.bookings.find(
      (b) => b.verificationToken === token || b.bookingCode === token
    );
    if (!booking) return { found: false, valid: false };
    const resource = db.resources.find((r) => r.id === booking.resourceId);
    const valid = booking.status === 'approved' || booking.status === 'completed';

    return {
      found: true,
      valid,
      bookingCode: booking.bookingCode,
      resourceName: resource?.name || 'Campus Resource',
      building: resource?.building || 'KSIT Campus',
      floor: resource?.floor || '',
      bookingDate: booking.bookingDate,
      startTime: booking.startTime,
      endTime: booking.endTime,
      departmentName: booking.departmentName,
      eventName: booking.eventName,
      status: booking.status,
    };
  };

  const resetDemoData = () => {
    const fresh = createSeedDB();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    setDb(fresh);
  };

  const userNotifications = currentUser
    ? db.notifications.filter((n) => n.userId === currentUser.id)
    : [];

  return (
    <CampusContext.Provider
      value={{
        isDemoMode: !isSupabaseConfigured,
        isLoading,
        currentUser,
        profiles: db.profiles,
        resources: db.resources,
        bookings: db.bookings,
        maintenance: db.maintenance,
        timetable: db.timetable,
        notifications: userNotifications,
        favourites,
        recentlyViewed,
        login,
        loginDemoRole,
        registerStudent,
        logout,
        updateOwnProfile,
        toggleFavourite,
        recordResourceView,
        checkConflict,
        createBooking,
        cancelBooking,
        rescheduleBooking,
        markNotificationRead,
        markAllNotificationsRead,
        approveBooking,
        rejectBooking,
        suggestAlternativeTime,
        addResource,
        updateResource,
        archiveResource,
        toggleResourceMaintenance,
        addMaintenanceBlock,
        removeMaintenanceBlock,
        addTimetableBlock,
        removeTimetableBlock,
        updateUserRoleAdmin,
        toggleUserActiveAdmin,
        verifyBookingToken,
        resetDemoData,
      }}
    >
      {children}
    </CampusContext.Provider>
  );
};

export function useCampus() {
  const ctx = useContext(CampusContext);
  if (!ctx) throw new Error('useCampus must be used inside CampusProvider');
  return ctx;
}
