import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Heart,
  Mail,
  MapPin,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import { useCampus } from '@/context/CampusContext';
import { EquipmentIcon } from '@/components/ui/CommonUI';
import { findSimilarAvailableResources, isWindowBlocked } from '@/utils/conflictEngine';
import {
  formatTime12h,
  formatTimeRange,
  generateTimeSlots,
  getISTNow,
  minutesToTime,
  timeToMinutes,
} from '@/utils/time';

export const ResourceDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    resources,
    bookings,
    maintenance,
    timetable,
    favourites,
    toggleFavourite,
    recordResourceView,
  } = useCampus();

  const ist = getISTNow();
  const [selectedDate, setSelectedDate] = useState(ist.dateStr);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  const resource = resources.find((r) => r.id === id);

  useEffect(() => {
    if (resource) {
      recordResourceView(resource.id);
      setActiveImageIdx(0);
    }
  }, [resource?.id, recordResourceView]);

  const timeSlots = useMemo(() => {
    if (!resource) return [];
    return generateTimeSlots(resource.openTime, resource.closeTime, resource.slotDurationMinutes);
  }, [resource]);

  const slotStatuses = useMemo(() => {
    if (!resource) return [];
    return timeSlots.map((slot) => {
      const endSlot = minutesToTime(timeToMinutes(slot) + resource.slotDurationMinutes);
      const isPast =
        selectedDate < ist.dateStr ||
        (selectedDate === ist.dateStr && timeToMinutes(slot) <= ist.minutesFromMidnight);
      const block = isWindowBlocked(
        resource,
        selectedDate,
        slot,
        endSlot,
        bookings,
        maintenance,
        timetable
      );
      return {
        slot,
        endSlot,
        isPast,
        blocked: block.blocked || isPast,
        type: block.type,
        reason: isPast ? 'Elapsed time' : block.reason,
      };
    });
  }, [resource, timeSlots, selectedDate, ist.dateStr, ist.minutesFromMidnight, bookings, maintenance, timetable]);

  const availableSlotCount = slotStatuses.filter((s) => !s.blocked).length;

  const alternatives = useMemo(() => {
    if (!resource || (availableSlotCount > 0 && !resource.underMaintenance)) return [];
    return findSimilarAvailableResources(
      resource,
      selectedDate,
      '10:00',
      '12:00',
      Math.min(resource.capacity, 20),
      resources,
      bookings,
      maintenance,
      timetable
    );
  }, [resource, availableSlotCount, selectedDate, resources, bookings, maintenance, timetable]);

  if (!resource) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-lg font-semibold">Resource not found</p>
        <button
          onClick={() => navigate('/explore')}
          className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Back to Explore
        </button>
      </div>
    );
  }

  const isFav = favourites.includes(resource.id);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => toggleFavourite(resource.id)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <Heart className={`h-4 w-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
            {isFav ? 'Saved' : 'Favourite'}
          </button>
          <button
            disabled={resource.underMaintenance}
            onClick={() => navigate(`/book?resourceId=${resource.id}&date=${selectedDate}`)}
            className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
          >
            Book Resource
          </button>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Gallery & Specs */}
        <div className="lg:col-span-7 space-y-6">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <img
              src={resource.images[activeImageIdx] || resource.images[0]}
              alt={resource.name}
              className="h-72 sm:h-96 w-full rounded-xl object-cover"
            />
            {resource.images.length > 1 && (
              <div className="mt-3 flex gap-2.5 overflow-x-auto">
                {resource.images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImageIdx(i)}
                    className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 ${
                      i === activeImageIdx ? 'border-indigo-600' : 'border-transparent opacity-70'
                    }`}
                  >
                    <img src={img} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                  {resource.category}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-mono font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {resource.code}
                </span>
                {resource.underMaintenance && (
                  <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 dark:bg-red-500/15 dark:text-red-300">
                    Under Maintenance
                  </span>
                )}
              </div>
              <h1 className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
                {resource.name}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {resource.description}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-slate-100 py-4 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <MapPin className="h-5 w-5 text-indigo-600 shrink-0" />
                <div>
                  <p className="text-[11px] text-slate-500">Location</p>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {resource.building}, {resource.floor} ({resource.roomNumber})
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Users className="h-5 w-5 text-indigo-600 shrink-0" />
                <div>
                  <p className="text-[11px] text-slate-500">Seating Capacity</p>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {resource.capacity} people
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="h-5 w-5 text-indigo-600 shrink-0" />
                <div>
                  <p className="text-[11px] text-slate-500">Working Hours (IST)</p>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {formatTimeRange(resource.openTime, resource.closeTime)}
                  </p>
                </div>
              </div>
            </div>

            {/* Equipment Grid */}
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                Equipment & Technical Amenities
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {resource.equipment.map((eq) => (
                  <div
                    key={eq.slug}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-200/70 bg-slate-50/70 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <EquipmentIcon
                      name={eq.iconName}
                      className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {eq.name}
                      </p>
                      <p className="text-[11px] text-slate-500">Qty: {eq.quantity}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Facilities & Guidelines */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Available Facilities
                </h3>
                <ul className="space-y-1.5">
                  {resource.facilities.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">
                  Usage Guidelines
                </h3>
                <ul className="space-y-1.5">
                  {resource.guidelines.map((g) => (
                    <li key={g} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                      {g}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Coordinator */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-3">
                <UserCheck className="h-5 w-5 text-indigo-600" />
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Coordinator: {resource.coordinatorName}
                  </p>
                  <p className="text-xs text-slate-500">{resource.departmentName}</p>
                </div>
              </div>
              <a
                href={`mailto:${resource.coordinatorEmail}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                <Mail className="h-3.5 w-3.5" />
                {resource.coordinatorEmail}
              </a>
            </div>
          </div>
        </div>

        {/* Right: Interactive Availability Slots & Alternatives */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-indigo-600" />
                  Availability Slots
                </h2>
                <p className="text-xs text-slate-500">Click an open slot to start booking</p>
              </div>
              <input
                type="date"
                min={ist.dateStr}
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            {resource.underMaintenance ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
                This resource is currently under scheduled maintenance. Check alternative resources
                below.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[420px] overflow-y-auto pr-1">
                {slotStatuses.map((s) => (
                  <button
                    key={s.slot}
                    disabled={s.blocked}
                    title={s.reason || 'Available — Click to book'}
                    onClick={() =>
                      navigate(
                        `/book?resourceId=${resource.id}&date=${selectedDate}&start=${s.slot}&end=${s.endSlot}`
                      )
                    }
                    className={`rounded-xl border px-2.5 py-2 text-left transition ${
                      s.isPast
                        ? 'border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed dark:border-slate-800 dark:bg-slate-800/40'
                        : s.blocked
                        ? 'border-red-200 bg-red-50/70 text-red-600 cursor-not-allowed dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300'
                        : 'border-emerald-200 bg-emerald-50/60 text-emerald-800 hover:border-emerald-400 hover:bg-emerald-100/70 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                    }`}
                  >
                    <p className="text-xs font-semibold">{formatTime12h(s.slot)}</p>
                    <p className="text-[10px] opacity-80">
                      {s.isPast ? 'Past' : s.blocked ? 'Reserved' : 'Available'}
                    </p>
                  </button>
                ))}
              </div>
            )}

            <button
              onClick={() => navigate(`/calendar?resourceId=${resource.id}`)}
              className="mt-4 w-full rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              Open Full Multi-Day Calendar
            </button>
          </div>

          {/* Alternative Resources when unavailable */}
          {alternatives.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 dark:border-amber-500/30 dark:bg-amber-500/10">
              <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                Suggested Alternative Resources
              </h3>
              <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-300">
                Similar spaces available on {selectedDate}:
              </p>
              <div className="mt-3 space-y-2.5">
                {alternatives.map((alt) => (
                  <div
                    key={alt.id}
                    onClick={() => navigate(`/resources/${alt.id}`)}
                    className="cursor-pointer flex items-center justify-between rounded-xl border border-amber-200/80 bg-white p-3 hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {alt.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {alt.building} • Capacity {alt.capacity}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-indigo-600">View →</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
