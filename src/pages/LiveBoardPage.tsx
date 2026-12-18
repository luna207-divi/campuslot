import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Info, Radio, Users } from 'lucide-react';
import { useCampus } from '@/context/CampusContext';
import { LiveStatus, Resource } from '@/types';
import { isWindowBlocked } from '@/utils/conflictEngine';
import { formatTime12h, getISTNow, minutesToTime, timesOverlap } from '@/utils/time';

export const LiveBoardPage: React.FC = () => {
  const { resources, bookings, maintenance, timetable } = useCampus();
  const navigate = useNavigate();
  const ist = getISTNow();

  const currentSlotStart = useMemo(() => {
    const m = Math.max(8 * 60, Math.min(17 * 60 + 30, Math.floor(ist.minutesFromMidnight / 30) * 30));
    return minutesToTime(m);
  }, [ist.minutesFromMidnight]);
  const currentSlotEnd = useMemo(() => {
    const [h, m] = currentSlotStart.split(':').map(Number);
    return minutesToTime(h * 60 + m + 30);
  }, [currentSlotStart]);

  const nextSlotStart = currentSlotEnd;
  const nextSlotEnd = useMemo(() => {
    const [h, m] = nextSlotStart.split(':').map(Number);
    return minutesToTime(h * 60 + m + 30);
  }, [nextSlotStart]);

  const activeResources = useMemo(
    () => resources.filter((r) => !r.isArchived),
    [resources]
  );

  const getLiveState = (res: Resource): { status: LiveStatus; label: string } => {
    if (res.underMaintenance) return { status: 'maintenance', label: 'Under Maintenance' };

    const pendingNow = bookings.find(
      (b) =>
        b.resourceId === res.id &&
        b.bookingDate === ist.dateStr &&
        b.status === 'pending' &&
        timesOverlap(currentSlotStart, currentSlotEnd, b.startTime, b.endTime)
    );

    const nowBlock = isWindowBlocked(
      res,
      ist.dateStr,
      currentSlotStart,
      currentSlotEnd,
      bookings,
      maintenance,
      timetable
    );

    if (pendingNow) return { status: 'pending_approval', label: 'Pending Approval' };
    if (nowBlock.blocked) {
      const nextBlock = isWindowBlocked(
        res,
        ist.dateStr,
        nextSlotStart,
        nextSlotEnd,
        bookings,
        maintenance,
        timetable
      );
      if (!nextBlock.blocked) return { status: 'available_soon', label: 'Available Soon' };
      return { status: 'occupied', label: 'Currently Occupied' };
    }
    return { status: 'available_now', label: 'Available Now' };
  };

  const enriched = useMemo(
    () =>
      activeResources.map((r) => ({
        resource: r,
        live: getLiveState(r),
      })),
    [activeResources, bookings, maintenance, timetable, ist.dateStr, currentSlotStart]
  );

  // Counters
  const freeClassrooms = enriched.filter(
    (x) => x.resource.category === 'Classrooms' && x.live.status === 'available_now'
  ).length;
  const freeLabs = enriched.filter(
    (x) =>
      (x.resource.category === 'Computer Laboratories' ||
        x.resource.category === 'Electronics Laboratories' ||
        x.resource.category === 'Innovation and Project Labs') &&
      x.live.status === 'available_now'
  ).length;
  const freeSeminarHalls = enriched.filter(
    (x) =>
      (x.resource.category === 'Seminar Halls' || x.resource.category === 'Auditorium') &&
      x.live.status === 'available_now'
  ).length;

  // Group by Building -> Floor
  const groupedByBuilding = useMemo(() => {
    const map: Record<string, Record<string, typeof enriched>> = {};
    enriched.forEach((item) => {
      const b = item.resource.building;
      const f = item.resource.floor;
      if (!map[b]) map[b] = {};
      if (!map[b][f]) map[b][f] = [];
      map[b][f].push(item);
    });
    return map;
  }, [enriched]);

  const statusStyles: Record<LiveStatus, string> = {
    available_now:
      'border-emerald-300 bg-emerald-50/70 text-emerald-900 hover:border-emerald-500 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200',
    occupied:
      'border-red-300 bg-red-50/70 text-red-900 hover:border-red-500 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-200',
    available_soon:
      'border-sky-300 bg-sky-50/70 text-sky-900 hover:border-sky-500 dark:border-sky-500/35 dark:bg-sky-500/15 dark:text-sky-200',
    maintenance:
      'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
    pending_approval:
      'border-amber-300 bg-amber-50/70 text-amber-900 hover:border-amber-500 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200',
  };

  const dotColors: Record<LiveStatus, string> = {
    available_now: 'bg-emerald-500',
    occupied: 'bg-red-500',
    available_soon: 'bg-sky-500',
    maintenance: 'bg-slate-400',
    pending_approval: 'bg-amber-500',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            <Radio className="h-3.5 w-3.5 animate-pulse" />
            Live Schedule-Based Campus Board ({formatTime12h(currentSlotStart)} IST)
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Live Campus Availability Board
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
            Schematic campus layout showing schedule-based availability from live database bookings
            (no hardware occupancy sensors connected).
          </p>
        </div>
      </div>

      {/* Live Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Available Classrooms
          </p>
          <p className="mt-2 text-3xl font-bold text-emerald-600">{freeClassrooms}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Free Laboratories
          </p>
          <p className="mt-2 text-3xl font-bold text-indigo-600">{freeLabs}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Available Seminar Halls & Auditorium
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
            {freeSeminarHalls}
          </p>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-xs dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            ['available_now', 'Available Now'],
            ['occupied', 'Currently Occupied'],
            ['available_soon', 'Available Soon'],
            ['pending_approval', 'Pending Approval'],
            ['maintenance', 'Under Maintenance'],
          ] as Array<[LiveStatus, string]>
        ).map(([key, label]) => (
          <span key={key} className="inline-flex items-center gap-2 font-medium">
            <span className={`h-2.5 w-2.5 rounded-full ${dotColors[key]}`} />
            {label}
          </span>
        ))}
      </div>

      {/* Schematic Building & Floor Grid */}
      <div className="space-y-6">
        {Object.entries(groupedByBuilding).map(([building, floors]) => (
          <div
            key={building}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-5"
          >
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
              <Building2 className="h-5 w-5 text-indigo-600" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">{building}</h2>
            </div>

            <div className="space-y-4">
              {Object.entries(floors).map(([floor, items]) => (
                <div key={floor}>
                  <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {floor}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {items.map(({ resource, live }) => (
                      <button
                        key={resource.id}
                        onClick={() => navigate(`/resources/${resource.id}`)}
                        className={`rounded-xl border p-3.5 text-left transition hover:-translate-y-0.5 ${
                          statusStyles[live.status]
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono font-bold">
                            {resource.roomNumber}
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                            <span className={`h-2 w-2 rounded-full ${dotColors[live.status]}`} />
                            {live.label}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm font-bold truncate">{resource.name}</p>
                        <p className="mt-1 text-[11px] opacity-80 flex items-center gap-1">
                          <Users className="h-3 w-3" /> Capacity {resource.capacity} •{' '}
                          {resource.category}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
