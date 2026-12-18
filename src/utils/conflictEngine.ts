import {
  Booking,
  ConflictAlternativeSlot,
  ConflictAnalysis,
  MaintenanceBlock,
  Resource,
  TimetableBlock,
} from '@/types';
import {
  addDays,
  formatTimeRange,
  getDayOfWeek,
  getISTNow,
  minutesToTime,
  timeToMinutes,
  timesOverlap,
} from './time';

export interface SlotCheckInput {
  resourceId: string;
  date: string;
  startTime: string;
  endTime: string;
  participants: number;
  userId?: string;
  excludeBookingId?: string;
}

/**
 * Checks whether a single slot window is blocked by bookings, maintenance, or timetable.
 */
export function isWindowBlocked(
  resource: Resource,
  date: string,
  startTime: string,
  endTime: string,
  bookings: Booking[],
  maintenance: MaintenanceBlock[],
  timetable: TimetableBlock[],
  excludeBookingId?: string
): { blocked: boolean; type?: 'overlap' | 'maintenance' | 'timetable'; reason?: string } {
  if (resource.underMaintenance) {
    return {
      blocked: true,
      type: 'maintenance',
      reason: `${resource.name} is currently under scheduled maintenance.`,
    };
  }

  const maint = maintenance.find(
    (m) =>
      m.isActive &&
      m.resourceId === resource.id &&
      date >= m.startDate &&
      date <= m.endDate &&
      timesOverlap(startTime, endTime, m.startTime, m.endTime)
  );
  if (maint) {
    return {
      blocked: true,
      type: 'maintenance',
      reason: `Blocked for maintenance: ${maint.title} (${formatTimeRange(maint.startTime, maint.endTime)}).`,
    };
  }

  const dow = getDayOfWeek(date);
  const tt = timetable.find(
    (t) =>
      t.isActive &&
      t.resourceId === resource.id &&
      t.dayOfWeek === dow &&
      timesOverlap(startTime, endTime, t.startTime, t.endTime)
  );
  if (tt) {
    return {
      blocked: true,
      type: 'timetable',
      reason: `Reserved for academic timetable: ${tt.courseCode} – ${tt.title} (${formatTimeRange(tt.startTime, tt.endTime)}).`,
    };
  }

  const conflictBooking = bookings.find(
    (b) =>
      b.id !== excludeBookingId &&
      b.resourceId === resource.id &&
      b.bookingDate === date &&
      (b.status === 'pending' || b.status === 'approved') &&
      timesOverlap(startTime, endTime, b.startTime, b.endTime)
  );
  if (conflictBooking) {
    return {
      blocked: true,
      type: 'overlap',
      reason: 'This resource is already reserved during your selected time.',
    };
  }

  return { blocked: false };
}

/**
 * Full Smart Conflict Detection & Alternative Recommender.
 */
export function analyzeBookingConflict(
  input: SlotCheckInput,
  resources: Resource[],
  bookings: Booking[],
  maintenance: MaintenanceBlock[],
  timetable: TimetableBlock[]
): ConflictAnalysis {
  const resource = resources.find((r) => r.id === input.resourceId);
  if (!resource || resource.isArchived) {
    return {
      hasConflict: true,
      conflictType: 'maintenance',
      reason: 'Selected resource is not available.',
      nextAvailableSlots: [],
      similarResources: [],
      alternativeDates: [],
    };
  }

  const ist = getISTNow();
  const startMin = timeToMinutes(input.startTime);
  const endMin = timeToMinutes(input.endTime);

  if (endMin <= startMin) {
    return {
      hasConflict: true,
      conflictType: 'invalid_time',
      reason: 'End time must be later than start time.',
      nextAvailableSlots: [],
      similarResources: [],
      alternativeDates: [],
    };
  }

  if (
    input.date < ist.dateStr ||
    (input.date === ist.dateStr && startMin <= ist.minutesFromMidnight)
  ) {
    return {
      hasConflict: true,
      conflictType: 'past',
      reason: 'Cannot book past dates or elapsed time slots.',
      nextAvailableSlots: findNextAvailableSlots(
        resource,
        ist.dateStr,
        endMin - startMin,
        bookings,
        maintenance,
        timetable,
        3,
        input.excludeBookingId
      ),
      similarResources: [],
      alternativeDates: findAlternativeDates(
        resource,
        ist.dateStr,
        input.startTime,
        input.endTime,
        bookings,
        maintenance,
        timetable
      ),
    };
  }

  if (
    startMin < timeToMinutes(resource.openTime) ||
    endMin > timeToMinutes(resource.closeTime)
  ) {
    return {
      hasConflict: true,
      conflictType: 'hours',
      reason: `${resource.name} operates between ${formatTimeRange(resource.openTime, resource.closeTime)}.`,
      nextAvailableSlots: findNextAvailableSlots(
        resource,
        input.date,
        endMin - startMin,
        bookings,
        maintenance,
        timetable,
        3,
        input.excludeBookingId
      ),
      similarResources: [],
      alternativeDates: [],
    };
  }

  if (input.participants > resource.capacity) {
    const largerResources = resources
      .filter(
        (r) =>
          !r.isArchived &&
          !r.underMaintenance &&
          r.id !== resource.id &&
          r.capacity >= input.participants &&
          !isWindowBlocked(
            r,
            input.date,
            input.startTime,
            input.endTime,
            bookings,
            maintenance,
            timetable
          ).blocked
      )
      .slice(0, 3);

    return {
      hasConflict: true,
      conflictType: 'capacity',
      reason: `Requested ${input.participants} participants exceeds ${resource.name} seating capacity (${resource.capacity}).`,
      nextAvailableSlots: [],
      similarResources: largerResources,
      alternativeDates: [],
    };
  }

  // Duplicate booking prevention for same user + resource + date + overlapping window
  if (input.userId) {
    const dup = bookings.find(
      (b) =>
        b.id !== input.excludeBookingId &&
        b.userId === input.userId &&
        b.resourceId === resource.id &&
        b.bookingDate === input.date &&
        (b.status === 'pending' || b.status === 'approved') &&
        timesOverlap(input.startTime, input.endTime, b.startTime, b.endTime)
    );
    if (dup) {
      return {
        hasConflict: true,
        conflictType: 'duplicate',
        reason: `You already have an active booking (${dup.bookingCode}) for this resource during the selected time.`,
        nextAvailableSlots: findNextAvailableSlots(
          resource,
          input.date,
          endMin - startMin,
          bookings,
          maintenance,
          timetable,
          3,
          input.excludeBookingId
        ),
        similarResources: findSimilarAvailableResources(
          resource,
          input.date,
          input.startTime,
          input.endTime,
          input.participants,
          resources,
          bookings,
          maintenance,
          timetable
        ),
        alternativeDates: findAlternativeDates(
          resource,
          input.date,
          input.startTime,
          input.endTime,
          bookings,
          maintenance,
          timetable
        ),
      };
    }
  }

  const blockCheck = isWindowBlocked(
    resource,
    input.date,
    input.startTime,
    input.endTime,
    bookings,
    maintenance,
    timetable,
    input.excludeBookingId
  );

  if (blockCheck.blocked) {
    const duration = endMin - startMin;
    return {
      hasConflict: true,
      conflictType: blockCheck.type,
      reason: blockCheck.reason || 'This resource is already reserved during your selected time.',
      nextAvailableSlots: findNextAvailableSlots(
        resource,
        input.date,
        duration,
        bookings,
        maintenance,
        timetable,
        3,
        input.excludeBookingId
      ),
      similarResources: findSimilarAvailableResources(
        resource,
        input.date,
        input.startTime,
        input.endTime,
        input.participants,
        resources,
        bookings,
        maintenance,
        timetable
      ),
      alternativeDates: findAlternativeDates(
        resource,
        input.date,
        input.startTime,
        input.endTime,
        bookings,
        maintenance,
        timetable
      ),
    };
  }

  return {
    hasConflict: false,
    nextAvailableSlots: [],
    similarResources: [],
    alternativeDates: [],
  };
}

/**
 * Recommends the next N available windows of the requested duration across today + upcoming days.
 */
export function findNextAvailableSlots(
  resource: Resource,
  startDate: string,
  durationMinutes: number,
  bookings: Booking[],
  maintenance: MaintenanceBlock[],
  timetable: TimetableBlock[],
  limit = 3,
  excludeBookingId?: string
): ConflictAlternativeSlot[] {
  if (resource.underMaintenance || resource.isArchived) return [];
  const ist = getISTNow();
  const results: ConflictAlternativeSlot[] = [];
  const openMin = timeToMinutes(resource.openTime);
  const closeMin = timeToMinutes(resource.closeTime);
  const step = resource.slotDurationMinutes || 30;

  for (let dayOffset = 0; dayOffset <= 7 && results.length < limit; dayOffset++) {
    const candidateDate = addDays(startDate, dayOffset);
    if (candidateDate < ist.dateStr) continue;

    for (let t = openMin; t + durationMinutes <= closeMin && results.length < limit; t += step) {
      if (candidateDate === ist.dateStr && t <= ist.minutesFromMidnight) continue;

      const sTime = minutesToTime(t);
      const eTime = minutesToTime(t + durationMinutes);

      const check = isWindowBlocked(
        resource,
        candidateDate,
        sTime,
        eTime,
        bookings,
        maintenance,
        timetable,
        excludeBookingId
      );

      if (!check.blocked) {
        // Avoid clustering overlapping recommendations on the exact same hour unless needed
        const overlapsExistingRec = results.some(
          (r) => r.date === candidateDate && timesOverlap(r.startTime, r.endTime, sTime, eTime)
        );
        if (!overlapsExistingRec) {
          results.push({
            date: candidateDate,
            startTime: sTime,
            endTime: eTime,
            label: `${candidateDate === ist.dateStr ? 'Today' : candidateDate}, ${formatTimeRange(sTime, eTime)}`,
          });
        }
      }
    }
  }

  return results;
}

export function findSimilarAvailableResources(
  target: Resource,
  date: string,
  startTime: string,
  endTime: string,
  participants: number,
  resources: Resource[],
  bookings: Booking[],
  maintenance: MaintenanceBlock[],
  timetable: TimetableBlock[]
): Resource[] {
  return resources
    .filter(
      (r) =>
        r.id !== target.id &&
        !r.isArchived &&
        !r.underMaintenance &&
        r.capacity >= participants &&
        !isWindowBlocked(r, date, startTime, endTime, bookings, maintenance, timetable).blocked
    )
    .sort((a, b) => {
      const aSameCat = a.category === target.category ? 0 : 1;
      const bSameCat = b.category === target.category ? 0 : 1;
      if (aSameCat !== bSameCat) return aSameCat - bSameCat;
      return Math.abs(a.capacity - target.capacity) - Math.abs(b.capacity - target.capacity);
    })
    .slice(0, 3);
}

export function findAlternativeDates(
  resource: Resource,
  baseDate: string,
  startTime: string,
  endTime: string,
  bookings: Booking[],
  maintenance: MaintenanceBlock[],
  timetable: TimetableBlock[]
): string[] {
  if (resource.underMaintenance || resource.isArchived) return [];
  const ist = getISTNow();
  const dates: string[] = [];
  for (let i = 1; i <= 10 && dates.length < 3; i++) {
    const candidate = addDays(baseDate, i);
    if (candidate < ist.dateStr) continue;
    if (
      !isWindowBlocked(resource, candidate, startTime, endTime, bookings, maintenance, timetable)
        .blocked
    ) {
      dates.push(candidate);
    }
  }
  return dates;
}
