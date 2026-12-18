import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Building2,
  CalendarCheck,
  Clock,
  Heart,
  Hourglass,
  MapPin,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useCampus } from '@/context/CampusContext';
import { AnimatedCounter, BookingStatusBadge, SkeletonCard } from '@/components/ui/CommonUI';
import { RESOURCE_CATEGORIES } from '@/data/seedData';
import { isWindowBlocked } from '@/utils/conflictEngine';
import { formatDisplayDate, formatTimeRange, getISTNow, minutesToTime } from '@/utils/time';

export const DashboardPage: React.FC = () => {
  const {
    currentUser,
    resources,
    bookings,
    maintenance,
    timetable,
    notifications,
    favourites,
    recentlyViewed,
    isLoading,
  } = useCampus();
  const navigate = useNavigate();
  const ist = getISTNow();

  // Quick Availability Search state
  const [quickCategory, setQuickCategory] = useState<string>('');
  const [quickDate, setQuickDate] = useState<string>(ist.dateStr);
  const [quickStart, setQuickStart] = useState<string>('10:00');
  const [quickEnd, setQuickEnd] = useState<string>('12:00');
  const [quickPeople, setQuickPeople] = useState<number>(20);

  const activeResources = useMemo(() => resources.filter((r) => !r.isArchived), [resources]);

  // Determine current 30-min slot window for "Available Right Now"
  const nowSlotStart = useMemo(() => {
    const clampedMin = Math.max(8 * 60, Math.min(17 * 60 + 30, Math.floor(ist.minutesFromMidnight / 30) * 30));
    return minutesToTime(clampedMin);
  }, [ist.minutesFromMidnight]);
  const nowSlotEnd = useMemo(() => {
    const [h, m] = nowSlotStart.split(':').map(Number);
    return minutesToTime(h * 60 + m + 30);
  }, [nowSlotStart]);

  const availableNowResources = useMemo(() => {
    return activeResources.filter(
      (r) =>
        !isWindowBlocked(r, ist.dateStr, nowSlotStart, nowSlotEnd, bookings, maintenance, timetable)
          .blocked
    );
  }, [activeResources, ist.dateStr, nowSlotStart, nowSlotEnd, bookings, maintenance, timetable]);

  const myBookings = useMemo(
    () => bookings.filter((b) => b.userId === currentUser?.id),
    [bookings, currentUser?.id]
  );

  const upcomingBookings = useMemo(
    () =>
      myBookings
        .filter((b) => b.status === 'approved' && b.bookingDate >= ist.dateStr)
        .sort((a, b) => (a.bookingDate + a.startTime).localeCompare(b.bookingDate + b.startTime)),
    [myBookings, ist.dateStr]
  );

  const pendingRequests = useMemo(
    () => myBookings.filter((b) => b.status === 'pending'),
    [myBookings]
  );

  const completedBookings = useMemo(
    () => myBookings.filter((b) => b.status === 'completed'),
    [myBookings]
  );

  const todaysCampusSchedule = useMemo(
    () =>
      bookings
        .filter((b) => b.bookingDate === ist.dateStr && b.status === 'approved')
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
        .slice(0, 5),
    [bookings, ist.dateStr]
  );

  const favResources = useMemo(
    () => activeResources.filter((r) => favourites.includes(r.id)).slice(0, 4),
    [activeResources, favourites]
  );

  const recentResources = useMemo(
    () =>
      recentlyViewed
        .map((id) => activeResources.find((r) => r.id === id))
        .filter((r): r is NonNullable<typeof r> => Boolean(r))
        .slice(0, 4),
    [recentlyViewed, activeResources]
  );

  const firstName = currentUser?.fullName.split(' ')[0] || 'User';

  const handleQuickCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({
      category: quickCategory,
      date: quickDate,
      start: quickStart,
      end: quickEnd,
      capacity: String(quickPeople),
      onlyAvailable: 'true',
    });
    navigate(`/explore?${params.toString()}`);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-16 w-1/2 rounded-xl bg-slate-200 animate-pulse dark:bg-slate-800" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {ist.greeting}, {firstName} 👋
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Let&apos;s find the right space for your next idea.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => navigate('/smart-find')}
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
          >
            <Sparkles className="h-4 w-4" />
            Smart Find
          </button>
          <button
            onClick={() => navigate('/book')}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            New Booking
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 4 Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'Available Resources',
            value: availableNowResources.length,
            sub: `out of ${activeResources.length} active spaces`,
            icon: Building2,
            color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-400',
            onClick: () => navigate('/explore'),
          },
          {
            label: 'Upcoming Bookings',
            value: upcomingBookings.length,
            sub: 'Approved reservations ahead',
            icon: CalendarCheck,
            color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 dark:text-indigo-400',
            onClick: () => navigate('/bookings?tab=approved'),
          },
          {
            label: 'Pending Requests',
            value: pendingRequests.length,
            sub: 'Awaiting admin review',
            icon: Hourglass,
            color: 'text-amber-600 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-400',
            onClick: () => navigate('/bookings?tab=pending'),
          },
          {
            label: 'Completed Bookings',
            value: completedBookings.length,
            sub: 'Sessions successfully hosted',
            icon: Clock,
            color: 'text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-300',
            onClick: () => navigate('/bookings?tab=completed'),
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              onClick={card.onClick}
              className="group text-left rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-slate-900 dark:text-white">
                <AnimatedCounter value={card.value} />
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{card.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Quick Availability Search Bar */}
      <form
        onSubmit={handleQuickCheck}
        className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Quick Availability Check
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Filter KSIT spaces for a specific date, time window, and group size.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Resource Type
            </label>
            <select
              value={quickCategory}
              onChange={(e) => setQuickCategory(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Resource Categories</option>
              {RESOURCE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Date (IST)
            </label>
            <input
              type="date"
              min={ist.dateStr}
              value={quickDate}
              onChange={(e) => setQuickDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Start Time
            </label>
            <input
              type="time"
              value={quickStart}
              onChange={(e) => setQuickStart(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              End Time
            </label>
            <input
              type="time"
              value={quickEnd}
              onChange={(e) => setQuickEnd(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex gap-2 items-end">
            <div className="w-20 shrink-0">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                People
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={quickPeople}
                onChange={(e) => setQuickPeople(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 whitespace-nowrap"
            >
              <Search className="h-4 w-4" />
              Check Availability
            </button>
          </div>
        </div>
      </form>

      {/* Main 2-column Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left 2 Columns */}
        <div className="xl:col-span-2 space-y-6">
          {/* Available Right Now */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Available Right Now
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Open for {formatTimeRange(nowSlotStart, nowSlotEnd)} IST based on campus schedule
                </p>
              </div>
              <button
                onClick={() => navigate('/live-board')}
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Open Live Board →
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {availableNowResources.slice(0, 4).map((res) => (
                <div
                  key={res.id}
                  onClick={() => navigate(`/resources/${res.id}`)}
                  className="cursor-pointer group flex gap-3.5 rounded-xl border border-slate-200/80 p-3 transition hover:border-indigo-300 hover:bg-indigo-50/30 dark:border-slate-800 dark:hover:border-indigo-500/40"
                >
                  <img
                    src={res.images[0]}
                    alt={res.name}
                    className="h-20 w-24 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Available
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Users className="h-3 w-3" /> {res.capacity}
                      </span>
                    </div>
                    <h3 className="mt-1 truncate text-sm font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-white">
                      {res.name}
                    </h3>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3 w-3 shrink-0" /> {res.building} • {res.roomNumber}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Upcoming Reservations */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Upcoming Reservations
              </h2>
              <button
                onClick={() => navigate('/bookings')}
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Manage All →
              </button>
            </div>
            {myBookings.filter((b) => ['pending', 'approved'].includes(b.status)).length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-700">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No upcoming bookings yet.
                </p>
                <button
                  onClick={() => navigate('/explore')}
                  className="mt-2 text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Browse campus spaces
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {myBookings
                  .filter((b) => ['pending', 'approved'].includes(b.status))
                  .slice(0, 4)
                  .map((b) => {
                    const res = resources.find((r) => r.id === b.resourceId);
                    return (
                      <div
                        key={b.id}
                        onClick={() => navigate('/bookings')}
                        className="cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-3.5 transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={res?.images[0] || '/images/classroom.jpg'}
                            alt={res?.name}
                            className="h-12 w-14 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                                {b.bookingCode}
                              </span>
                              <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {b.eventName}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {res?.name} • {formatDisplayDate(b.bookingDate)} •{' '}
                              {formatTimeRange(b.startTime, b.endTime)}
                            </p>
                          </div>
                        </div>
                        <BookingStatusBadge status={b.status} />
                      </div>
                    );
                  })}
              </div>
            )}
          </section>

          {/* Recently Viewed & Favourites */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-3">
                Recently Viewed
              </h2>
              {recentResources.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Resources you inspect will appear here.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {recentResources.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => navigate(`/resources/${r.id}`)}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-100 p-2.5 text-left hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {r.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {r.category} • Cap {r.capacity}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Heart className="h-4 w-4 text-rose-500 fill-rose-500" />
                  Favourite Resources
                </h2>
                <button
                  onClick={() => navigate('/favourites')}
                  className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  View all
                </button>
              </div>
              {favResources.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Heart any lab or hall to keep it pinned here.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {favResources.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => navigate(`/resources/${r.id}`)}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-100 p-2.5 text-left hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {r.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {r.building} • {r.roomNumber}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Right Column: Today's Schedule + Recent Notifications */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Today&apos;s Campus Schedule
              </h2>
              <button
                onClick={() => navigate('/calendar')}
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Calendar
              </button>
            </div>
            {todaysCampusSchedule.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No approved campus events scheduled for the rest of today.
              </p>
            ) : (
              <div className="space-y-3">
                {todaysCampusSchedule.map((b) => {
                  const res = resources.find((r) => r.id === b.resourceId);
                  return (
                    <div
                      key={b.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        <span>{formatTimeRange(b.startTime, b.endTime)}</span>
                        <span>{res?.roomNumber}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                        {b.eventName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {res?.name} • {b.departmentName}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Bell className="h-4 w-4 text-indigo-600" />
                Recent Notifications
              </h2>
              <button
                onClick={() => navigate('/notifications')}
                className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                All
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                You are all caught up!
              </p>
            ) : (
              <div className="space-y-2.5">
                {notifications.slice(0, 4).map((n) => (
                  <div
                    key={n.id}
                    onClick={() => navigate('/notifications')}
                    className={`cursor-pointer rounded-xl border p-3 transition ${
                      n.isRead
                        ? 'border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900'
                        : 'border-indigo-100 bg-indigo-50/50 dark:border-indigo-500/25 dark:bg-indigo-500/10'
                    }`}
                  >
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {n.title}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                      {n.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
