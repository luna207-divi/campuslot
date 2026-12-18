import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
} from 'lucide-react';
import { useCampus } from '@/context/CampusContext';
import {
  addDays,
  formatDisplayDate,
  formatTime12h,
  formatTimeRange,
  generateTimeSlots,
  getDayOfWeek,
  getDurationLabel,
  getISTNow,
  minutesToTime,
  timeToMinutes,
  timesOverlap,
} from '@/utils/time';

type ViewMode = 'daily' | 'weekly' | 'monthly';

export const CalendarPage: React.FC = () => {
  const { resources, bookings, maintenance, timetable, currentUser } = useCampus();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const ist = getISTNow();

  const activeResources = useMemo(
    () => resources.filter((r) => !r.isArchived),
    [resources]
  );

  const [selectedResourceId, setSelectedResourceId] = useState(
    searchParams.get('resourceId') || activeResources[0]?.id || ''
  );
  const [viewMode, setViewMode] = useState<ViewMode>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(ist.dateStr);
  const [selectedSlots, setSelectedSlots] = useState<{ date: string; slots: string[] }>({
    date: ist.dateStr,
    slots: [],
  });

  const resource = activeResources.find((r) => r.id === selectedResourceId) || activeResources[0];

  const timeSlots = useMemo(() => {
    if (!resource) return generateTimeSlots('08:00', '18:00', 30);
    return generateTimeSlots(resource.openTime, resource.closeTime, resource.slotDurationMinutes);
  }, [resource]);

  const getSlotState = (dateStr: string, slot: string) => {
    if (!resource) return { status: 'unavailable' as const, label: 'Unavailable' };
    const endSlot = minutesToTime(timeToMinutes(slot) + resource.slotDurationMinutes);
    const isPast =
      dateStr < ist.dateStr ||
      (dateStr === ist.dateStr && timeToMinutes(slot) <= ist.minutesFromMidnight);

    if (resource.underMaintenance) {
      return { status: 'maintenance' as const, label: 'Maintenance' };
    }

    const maint = maintenance.find(
      (m) =>
        m.isActive &&
        m.resourceId === resource.id &&
        dateStr >= m.startDate &&
        dateStr <= m.endDate &&
        timesOverlap(slot, endSlot, m.startTime, m.endTime)
    );
    if (maint) return { status: 'maintenance' as const, label: maint.title };

    const dow = getDayOfWeek(dateStr);
    const tt = timetable.find(
      (t) =>
        t.isActive &&
        t.resourceId === resource.id &&
        t.dayOfWeek === dow &&
        timesOverlap(slot, endSlot, t.startTime, t.endTime)
    );
    if (tt) return { status: 'maintenance' as const, label: `${tt.courseCode} Class` };

    const b = bookings.find(
      (bk) =>
        bk.resourceId === resource.id &&
        bk.bookingDate === dateStr &&
        (bk.status === 'pending' || bk.status === 'approved') &&
        timesOverlap(slot, endSlot, bk.startTime, bk.endTime)
    );
    if (b) {
      if (b.userId === currentUser?.id) {
        return { status: 'mine' as const, label: `My Booking (${b.bookingCode})` };
      }
      if (b.status === 'pending') {
        return { status: 'pending' as const, label: 'Pending Request' };
      }
      return { status: 'booked' as const, label: 'Booked' };
    }

    if (isPast) return { status: 'past' as const, label: 'Elapsed' };
    return { status: 'available' as const, label: 'Available' };
  };

  // Consecutive slot selection logic
  const handleSlotClick = (dateStr: string, slot: string) => {
    const state = getSlotState(dateStr, slot);
    if (state.status !== 'available') return;

    const step = resource?.slotDurationMinutes || 30;
    if (selectedSlots.date !== dateStr || selectedSlots.slots.length === 0) {
      setSelectedSlots({ date: dateStr, slots: [slot] });
      return;
    }

    const sorted = [...selectedSlots.slots].sort();
    const firstMin = timeToMinutes(sorted[0]);
    const lastMin = timeToMinutes(sorted[sorted.length - 1]);
    const clickedMin = timeToMinutes(slot);

    if (sorted.includes(slot)) {
      // Deselect from ends or reset to single
      if (slot === sorted[0] || slot === sorted[sorted.length - 1]) {
        const remaining = sorted.filter((s) => s !== slot);
        setSelectedSlots({ date: dateStr, slots: remaining });
      } else {
        setSelectedSlots({ date: dateStr, slots: [slot] });
      }
      return;
    }

    // Extend consecutively if adjacent or fill gap if all slots in range are available
    const rangeStart = Math.min(firstMin, clickedMin);
    const rangeEnd = Math.max(lastMin, clickedMin);
    const candidateSlots: string[] = [];
    let allFree = true;
    for (let m = rangeStart; m <= rangeEnd; m += step) {
      const s = minutesToTime(m);
      if (getSlotState(dateStr, s).status !== 'available') {
        allFree = false;
        break;
      }
      candidateSlots.push(s);
    }

    if (allFree) {
      setSelectedSlots({ date: dateStr, slots: candidateSlots });
    } else {
      setSelectedSlots({ date: dateStr, slots: [slot] });
    }
  };

  const previewRange = useMemo(() => {
    if (selectedSlots.slots.length === 0 || !resource) return null;
    const sorted = [...selectedSlots.slots].sort();
    const startTime = sorted[0];
    const endTime = minutesToTime(
      timeToMinutes(sorted[sorted.length - 1]) + resource.slotDurationMinutes
    );
    return { date: selectedSlots.date, startTime, endTime };
  }, [selectedSlots, resource]);

  const weekDates = useMemo(() => {
    const dow = getDayOfWeek(selectedDate);
    const mondayOffset = dow === 0 ? -6 : 1 - dow;
    const startOfWeek = addDays(selectedDate, mondayOffset);
    return Array.from({ length: 7 }, (_, i) => addDays(startOfWeek, i));
  }, [selectedDate]);

  const monthDates = useMemo(() => {
    const [y, m] = selectedDate.split('-').map(Number);
    const firstDayStr = `${y}-${String(m).padStart(2, '0')}-01`;
    const firstDow = getDayOfWeek(firstDayStr);
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells: Array<string | null> = Array.from({ length: firstDow }, () => null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    return cells;
  }, [selectedDate]);

  const navigatePeriod = (dir: -1 | 1) => {
    if (viewMode === 'daily') setSelectedDate(addDays(selectedDate, dir));
    else if (viewMode === 'weekly') setSelectedDate(addDays(selectedDate, dir * 7));
    else {
      const [y, m] = selectedDate.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1 + dir, 1));
      setSelectedDate(
        `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-01`
      );
    }
  };

  const slotColorClasses = {
    available:
      'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:border-emerald-400 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
    booked:
      'border-red-200 bg-red-50/80 text-red-700 cursor-not-allowed dark:border-red-500/25 dark:bg-red-500/15 dark:text-red-300',
    pending:
      'border-amber-200 bg-amber-50/80 text-amber-800 cursor-not-allowed dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300',
    maintenance:
      'border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400',
    past:
      'border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed dark:border-slate-800 dark:bg-slate-900 dark:text-slate-600',
    mine:
      'border-indigo-300 bg-indigo-50 text-indigo-800 cursor-not-allowed dark:border-indigo-500/40 dark:bg-indigo-500/20 dark:text-indigo-200',
    unavailable:
      'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed dark:border-slate-800 dark:bg-slate-900 dark:text-slate-600',
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Interactive Availability Calendar
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Select consecutive 30-minute IST slots (8:00 AM – 6:00 PM) directly on the schedule.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={resource?.id || ''}
            onChange={(e) => {
              setSelectedResourceId(e.target.value);
              setSelectedSlots({ date: selectedDate, slots: [] });
            }}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-900"
          >
            {activeResources.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.roomNumber})
              </option>
            ))}
          </select>

          <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
            {(['daily', 'weekly', 'monthly'] as ViewMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setViewMode(m)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  viewMode === m
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Navigation & Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigatePeriod(-1)}
            className="rounded-xl border border-slate-200 p-2 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            aria-label="Previous"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => setSelectedDate(ist.dateStr)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Today
          </button>
          <button
            onClick={() => navigatePeriod(1)}
            className="rounded-xl border border-slate-200 p-2 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            aria-label="Next"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="ml-2 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {[
            { label: 'Available', dot: 'bg-emerald-500' },
            { label: 'Booked', dot: 'bg-red-500' },
            { label: 'Pending', dot: 'bg-amber-500' },
            { label: 'My Bookings', dot: 'bg-indigo-600' },
            { label: 'Maintenance / Class', dot: 'bg-slate-400' },
          ].map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} />
              {item.label}
            </span>
          ))}
        </div>
      </div>

      {/* Main Layout: Calendar + Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          {viewMode === 'daily' && (
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <CalendarIcon className="h-4 w-4 text-indigo-600" />
                {formatDisplayDate(selectedDate)} — {resource?.name}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {timeSlots.map((slot) => {
                  const state = getSlotState(selectedDate, slot);
                  const isSelected =
                    selectedSlots.date === selectedDate && selectedSlots.slots.includes(slot);
                  return (
                    <button
                      key={slot}
                      disabled={state.status !== 'available'}
                      onClick={() => handleSlotClick(selectedDate, slot)}
                      className={`rounded-xl border p-3 text-left transition ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm ring-2 ring-indigo-500/30'
                          : slotColorClasses[state.status]
                      }`}
                    >
                      <p className="text-xs font-bold">{formatTime12h(slot)}</p>
                      <p className="mt-0.5 truncate text-[11px] opacity-85">
                        {isSelected ? 'Selected' : state.label}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'weekly' && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr>
                    <th className="p-2 text-left text-slate-500 font-semibold w-20">Time</th>
                    {weekDates.map((d) => (
                      <th key={d} className="p-2 text-center font-semibold text-slate-700 dark:text-slate-200 min-w-[92px]">
                        {formatDisplayDate(d).slice(0, 10)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {timeSlots.map((slot) => (
                    <tr key={slot} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="p-2 font-medium text-slate-500 whitespace-nowrap">
                        {formatTime12h(slot)}
                      </td>
                      {weekDates.map((d) => {
                        const state = getSlotState(d, slot);
                        const isSelected =
                          selectedSlots.date === d && selectedSlots.slots.includes(slot);
                        return (
                          <td key={d} className="p-1">
                            <button
                              disabled={state.status !== 'available'}
                              onClick={() => handleSlotClick(d, slot)}
                              title={state.label}
                              className={`w-full rounded-lg border py-1.5 px-1 text-[10px] font-semibold transition ${
                                isSelected
                                  ? 'border-indigo-600 bg-indigo-600 text-white'
                                  : slotColorClasses[state.status]
                              }`}
                            >
                              {isSelected ? 'Selected' : state.status === 'available' ? 'Free' : state.label.slice(0, 8)}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {viewMode === 'monthly' && (
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
                {selectedDate.slice(0, 7)} — Click any date to inspect slots
              </h2>
              <div className="grid grid-cols-7 gap-2 text-center text-xs font-semibold text-slate-500 mb-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-2">
                {monthDates.map((d, i) => {
                  if (!d) return <div key={`empty-${i}`} className="h-20" />;
                  const dayBookings = bookings.filter(
                    (b) =>
                      b.resourceId === resource?.id &&
                      b.bookingDate === d &&
                      (b.status === 'approved' || b.status === 'pending')
                  );
                  const isPast = d < ist.dateStr;
                  return (
                    <button
                      key={d}
                      disabled={isPast}
                      onClick={() => {
                        setSelectedDate(d);
                        setViewMode('daily');
                      }}
                      className={`flex h-20 flex-col justify-between rounded-xl border p-2 text-left transition ${
                        d === selectedDate
                          ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-500/15'
                          : isPast
                          ? 'border-slate-100 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900'
                          : 'border-slate-200 hover:border-indigo-300 dark:border-slate-800'
                      }`}
                    >
                      <span className="text-xs font-bold">{Number(d.slice(-2))}</span>
                      <div className="space-y-0.5">
                        {dayBookings.length > 0 ? (
                          <span className="block truncate rounded bg-red-100 px-1 py-0.5 text-[10px] font-medium text-red-700 dark:bg-red-500/20 dark:text-red-300">
                            {dayBookings.length} slot{dayBookings.length > 1 ? 's' : ''} busy
                          </span>
                        ) : (
                          !isPast && (
                            <span className="block rounded bg-emerald-50 px-1 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                              Open
                            </span>
                          )
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Booking Preview Card */}
        <div className="xl:col-span-4 space-y-5">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="h-4 w-4 text-indigo-600" />
              Booking Preview
            </h3>
            {previewRange && resource ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 dark:border-indigo-500/25 dark:bg-indigo-500/10 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                    Selected Slot
                  </p>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    {resource.name}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Date: {formatDisplayDate(previewRange.date)}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Time: {formatTimeRange(previewRange.startTime, previewRange.endTime)}
                  </p>
                  <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                    Duration: {getDurationLabel(previewRange.startTime, previewRange.endTime)}
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => setSelectedSlots({ date: selectedDate, slots: [] })}
                    className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    Clear
                  </button>
                  <button
                    onClick={() =>
                      navigate(
                        `/book?resourceId=${resource.id}&date=${previewRange.date}&start=${previewRange.startTime}&end=${previewRange.endTime}`
                      )
                    }
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    Continue to Book
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-700">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click one or more consecutive green slots on the calendar to preview your
                  reservation window.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
