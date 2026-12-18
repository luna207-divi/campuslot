import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  AreaChart,
  Area,
} from 'recharts';
import {
  Activity,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Hourglass,
  Users,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useCampus } from '@/context/CampusContext';
import { useToast } from '@/context/ToastContext';
import { AnimatedCounter, BookingStatusBadge } from '@/components/ui/CommonUI';
import { isWindowBlocked } from '@/utils/conflictEngine';
import { addDays, formatDisplayDate, formatTimeRange, getISTNow, minutesToTime, timeToMinutes } from '@/utils/time';

const CHART_COLORS = ['#4F46E5', '#16A34A', '#F59E0B', '#0EA5E9', '#EC4899', '#8B5CF6'];

export const AdminOverviewPage: React.FC<{ analyticsFocused?: boolean }> = ({
  analyticsFocused = false,
}) => {
  const { resources, bookings, profiles, maintenance, timetable, approveBooking, rejectBooking } =
    useCampus();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const ist = getISTNow();

  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const activeResources = useMemo(() => resources.filter((r) => !r.isArchived), [resources]);
  const filteredBookings = useMemo(
    () =>
      deptFilter === 'all'
        ? bookings
        : bookings.filter((b) => b.departmentName === deptFilter),
    [bookings, deptFilter]
  );

  const nowSlotStart = useMemo(() => {
    const m = Math.max(8 * 60, Math.min(17 * 60 + 30, Math.floor(ist.minutesFromMidnight / 30) * 30));
    return minutesToTime(m);
  }, [ist.minutesFromMidnight]);
  const nowSlotEnd = useMemo(() => {
    const [h, m] = nowSlotStart.split(':').map(Number);
    return minutesToTime(h * 60 + m + 30);
  }, [nowSlotStart]);

  const availableNowCount = useMemo(
    () =>
      activeResources.filter(
        (r) =>
          !isWindowBlocked(r, ist.dateStr, nowSlotStart, nowSlotEnd, bookings, maintenance, timetable)
            .blocked
      ).length,
    [activeResources, ist.dateStr, nowSlotStart, nowSlotEnd, bookings, maintenance, timetable]
  );

  const todaysBookingsCount = bookings.filter(
    (b) => b.bookingDate === ist.dateStr && ['pending', 'approved'].includes(b.status)
  ).length;
  const pendingCount = bookings.filter((b) => b.status === 'pending').length;
  const approvedCount = bookings.filter((b) => b.status === 'approved').length;
  const maintenanceCount = activeResources.filter((r) => r.underMaintenance).length;

  // Resource utilization % over active working slots today (8 AM - 6 PM = 600 mins/resource)
  const utilizationPct = useMemo(() => {
    const totalCapacityMins = Math.max(activeResources.length * 600, 1);
    const bookedMinsToday = bookings
      .filter((b) => b.bookingDate === ist.dateStr && (b.status === 'approved' || b.status === 'completed'))
      .reduce((acc, b) => acc + Math.max(0, timeToMinutes(b.endTime) - timeToMinutes(b.startTime)), 0);
    return Math.min(100, Math.round((bookedMinsToday / totalCapacityMins) * 100));
  }, [activeResources.length, bookings, ist.dateStr]);

  // Weekly Booking Trends
  const weeklyTrendData = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(ist.dateStr, i - 4);
      const count = filteredBookings.filter((b) => b.bookingDate === d).length;
      return {
        date: d.slice(5),
        bookings: count,
      };
    });
  }, [filteredBookings, ist.dateStr]);

  // Most Booked Resources
  const topResourcesData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredBookings.forEach((b) => {
      counts[b.resourceId] = (counts[b.resourceId] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([resId, count]) => ({
        name: resources.find((r) => r.id === resId)?.name.slice(0, 18) || resId,
        bookings: count,
      }))
      .sort((a, b) => b.bookings - a.bookings)
      .slice(0, 6);
  }, [filteredBookings, resources]);

  // Department-wise Bookings
  const deptData = useMemo(() => {
    const counts: Record<string, number> = {};
    filteredBookings.forEach((b) => {
      const short = b.departmentName.split('(')[0].trim().slice(0, 20);
      counts[short] = (counts[short] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [filteredBookings]);

  // Peak Booking Hours
  const peakHoursData = useMemo(() => {
    const hours = ['08', '09', '10', '11', '12', '13', '14', '15', '16', '17'];
    return hours.map((h) => ({
      hour: `${h}:00`,
      count: filteredBookings.filter((b) => b.startTime.startsWith(h)).length,
    }));
  }, [filteredBookings]);

  // Approval vs Rejection stats
  const statusPieData = useMemo(
    () => [
      { name: 'Approved', value: filteredBookings.filter((b) => b.status === 'approved').length, color: '#16A34A' },
      { name: 'Pending', value: filteredBookings.filter((b) => b.status === 'pending').length, color: '#F59E0B' },
      { name: 'Completed', value: filteredBookings.filter((b) => b.status === 'completed').length, color: '#4F46E5' },
      { name: 'Rejected', value: filteredBookings.filter((b) => b.status === 'rejected').length, color: '#EF4444' },
      { name: 'Cancelled', value: filteredBookings.filter((b) => b.status === 'cancelled').length, color: '#64748B' },
    ].filter((d) => d.value > 0),
    [filteredBookings]
  );

  // Resource utilization percentage by category
  const categoryUtilizationData = useMemo(() => {
    const groups: Record<string, { resCount: number; bookedMins: number }> = {};
    activeResources.forEach((r) => {
      const cat = r.category.split(' ')[0];
      if (!groups[cat]) groups[cat] = { resCount: 0, bookedMins: 0 };
      groups[cat].resCount += 1;
    });
    filteredBookings
      .filter((b) => b.status === 'approved' || b.status === 'completed')
      .forEach((b) => {
        const res = resources.find((r) => r.id === b.resourceId);
        if (!res) return;
        const cat = res.category.split(' ')[0];
        if (!groups[cat]) groups[cat] = { resCount: 1, bookedMins: 0 };
        groups[cat].bookedMins += Math.max(0, timeToMinutes(b.endTime) - timeToMinutes(b.startTime));
      });
    return Object.entries(groups)
      .map(([category, val]) => ({
        category,
        utilization: Math.min(100, Math.round((val.bookedMins / Math.max(val.resCount * 600, 1)) * 100)),
      }))
      .slice(0, 7);
  }, [activeResources, filteredBookings, resources]);

  const handleQuickApprove = (id: string) => {
    const res = approveBooking(id);
    if (res.ok) {
      showToast({ title: 'Booking Approved', description: 'Student notified and pass issued.', variant: 'success' });
    } else {
      showToast({ title: 'Approval Blocked', description: res.error, variant: 'error' });
    }
  };

  const handleQuickReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectId) return;
    const res = rejectBooking(rejectId, rejectReason);
    if (res.ok) {
      showToast({ title: 'Booking Rejected', description: 'Requester notified with reason.', variant: 'info' });
      setRejectId(null);
      setRejectReason('');
    }
  };

  const stats = [
    { label: 'Total Resources', value: activeResources.length, icon: Building2, suffix: '' },
    { label: 'Available Now', value: availableNowCount, icon: CheckCircle2, suffix: '' },
    { label: "Today's Bookings", value: todaysBookingsCount, icon: CalendarCheck, suffix: '' },
    { label: 'Pending Requests', value: pendingCount, icon: Hourglass, suffix: '' },
    { label: 'Approved Bookings', value: approvedCount, icon: Clock, suffix: '' },
    { label: 'Under Maintenance', value: maintenanceCount, icon: Wrench, suffix: '' },
    { label: 'Registered Users', value: profiles.length, icon: Users, suffix: '' },
    { label: 'Utilization Rate', value: utilizationPct, icon: Activity, suffix: '%' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {analyticsFocused ? 'Analytics & Utilization Reports' : 'Administrator Overview'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Real-time campus resource metrics, booking queues, and department utilization.
          </p>
        </div>

        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="all">Filter Charts: All Departments</option>
          {Array.from(new Set(bookings.map((b) => b.departmentName))).map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {/* 8 Dynamic Statistics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {s.label}
                </span>
                <Icon className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <p className="mt-2.5 text-2xl font-bold text-slate-900 dark:text-white">
                <AnimatedCounter value={s.value} suffix={s.suffix} />
              </p>
            </div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Booking Trends */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
            Weekly Booking Trends
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyTrendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="bookings"
                  stroke="#4F46E5"
                  fill="#818CF8"
                  fillOpacity={0.25}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Most Booked Resources */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
            Most Booked Resources
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topResourcesData} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="bookings" fill="#4F46E5" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Peak Booking Hours */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
            Peak Booking Hours (IST)
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={peakHoursData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#818CF8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Department-wise & Approval Breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              Department Bookings
            </h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={deptData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={68}
                  >
                    {deptData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '10px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              Approval & Status Stats
            </h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={38}
                    outerRadius={68}
                  >
                    {statusPieData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '10px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Resource Utilization by Category Chart */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
          Resource Utilization by Category (%)
        </h2>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryUtilizationData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="category" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
              <Tooltip formatter={(val: number) => `${val}%`} />
              <Bar dataKey="utilization" fill="#16A34A" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Booking Requests Table */}
      {!analyticsFocused && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Recent Booking Requests
            </h2>
            <button
              onClick={() => navigate('/admin/requests')}
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Manage Full Queue →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">Booking ID</th>
                  <th className="py-2.5 pr-3 font-semibold">User</th>
                  <th className="py-2.5 pr-3 font-semibold">Resource</th>
                  <th className="py-2.5 pr-3 font-semibold">Date & Time</th>
                  <th className="py-2.5 pr-3 font-semibold">Purpose</th>
                  <th className="py-2.5 pr-3 font-semibold">Status</th>
                  <th className="py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {bookings.slice(0, 7).map((b) => {
                  const res = resources.find((r) => r.id === b.resourceId);
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 pr-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {b.bookingCode}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{b.userName}</p>
                        <p className="text-[11px] text-slate-500">{b.departmentName}</p>
                      </td>
                      <td className="py-3 pr-3 font-medium">{res?.name}</td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <p>{formatDisplayDate(b.bookingDate)}</p>
                        <p className="text-[11px] text-slate-500">
                          {formatTimeRange(b.startTime, b.endTime)}
                        </p>
                      </td>
                      <td className="py-3 pr-3">{b.purpose}</td>
                      <td className="py-3 pr-3">
                        <BookingStatusBadge status={b.status} />
                      </td>
                      <td className="py-3 text-right whitespace-nowrap space-x-1.5">
                        {b.status === 'pending' && (
                          <>
                            <button
                              onClick={() => handleQuickApprove(b.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Approve
                            </button>
                            <button
                              onClick={() => setRejectId(b.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                            >
                              <XCircle className="h-3 w-3" />
                              Reject
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => navigate('/admin/requests')}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:border-slate-700"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {rejectId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleQuickReject}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <h3 className="text-base font-bold">Reject Booking Request</h3>
            <textarea
              required
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Provide a clear reason for the student/faculty member..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectId(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Confirm Reject
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
