import React, { useState } from 'react';
import { CalendarOff, Plus, Shield, Trash2, UserCheck, UserX } from 'lucide-react';
import { useCampus } from '@/context/CampusContext';
import { useToast } from '@/context/ToastContext';
import { DEPARTMENTS } from '@/data/seedData';
import { UserRole } from '@/types';
import { formatDisplayDate, formatTimeRange, getISTNow } from '@/utils/time';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const AdminMaintenancePage: React.FC = () => {
  const {
    resources,
    maintenance,
    timetable,
    addMaintenanceBlock,
    removeMaintenanceBlock,
    addTimetableBlock,
    removeTimetableBlock,
  } = useCampus();
  const { showToast } = useToast();
  const ist = getISTNow();

  const activeResources = resources.filter((r) => !r.isArchived);

  // Maintenance form
  const [mResId, setMResId] = useState(activeResources[0]?.id || '');
  const [mTitle, setMTitle] = useState('');
  const [mReason, setMReason] = useState('');
  const [mStartDate, setMStartDate] = useState(ist.dateStr);
  const [mEndDate, setMEndDate] = useState(ist.dateStr);
  const [mStartTime, setMStartTime] = useState('08:00');
  const [mEndTime, setMEndTime] = useState('18:00');

  // Timetable form
  const [tResId, setTResId] = useState(activeResources[0]?.id || '');
  const [tTitle, setTTitle] = useState('');
  const [tCode, setTCode] = useState('');
  const [tFaculty, setTFaculty] = useState('Dr. Ananya Rao');
  const [tDept, setTDept] = useState(DEPARTMENTS[0]);
  const [tDow, setTDow] = useState(1);
  const [tStart, setTStart] = useState('09:00');
  const [tEnd, setTEnd] = useState('11:00');

  const handleAddMaint = (e: React.FormEvent) => {
    e.preventDefault();
    addMaintenanceBlock({
      resourceId: mResId,
      title: mTitle,
      reason: mReason,
      startDate: mStartDate,
      endDate: mEndDate,
      startTime: mStartTime,
      endTime: mEndTime,
      isActive: true,
    });
    setMTitle('');
    setMReason('');
    showToast({ title: 'Maintenance Block Scheduled', variant: 'success' });
  };

  const handleAddTimetable = (e: React.FormEvent) => {
    e.preventDefault();
    addTimetableBlock({
      resourceId: tResId,
      title: tTitle,
      courseCode: tCode.toUpperCase(),
      facultyName: tFaculty,
      departmentName: tDept,
      dayOfWeek: tDow,
      startTime: tStart,
      endTime: tEnd,
      isActive: true,
    });
    setTTitle('');
    setTCode('');
    showToast({ title: 'Academic Timetable Block Created', variant: 'success' });
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Maintenance & Academic Timetable Blocks
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Block specific time windows for servicing or reserve recurring weekly academic classes.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Maintenance Block Section */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <h2 className="text-base font-bold flex items-center gap-2">
            <CalendarOff className="h-4 w-4 text-amber-600" />
            Schedule Maintenance / Slot Block
          </h2>
          <form onSubmit={handleAddMaint} className="space-y-3 text-xs">
            <select
              value={mResId}
              onChange={(e) => setMResId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {activeResources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <input
              required
              value={mTitle}
              onChange={(e) => setMTitle(e.target.value)}
              placeholder="Maintenance title (e.g., Projector Lamp Replacement)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              required
              value={mReason}
              onChange={(e) => setMReason(e.target.value)}
              placeholder="Details / Reason"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block mb-1 font-medium">Start Date</label>
                <input
                  type="date"
                  value={mStartDate}
                  onChange={(e) => setMStartDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">End Date</label>
                <input
                  type="date"
                  value={mEndDate}
                  onChange={(e) => setMEndDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">Start Time</label>
                <input
                  type="time"
                  value={mStartTime}
                  onChange={(e) => setMStartTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium">End Time</label>
                <input
                  type="time"
                  value={mEndTime}
                  onChange={(e) => setMEndTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <Plus className="h-4 w-4" />
              Add Maintenance Block
            </button>
          </form>

          <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            {maintenance.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
              >
                <div>
                  <p className="font-bold">
                    {resources.find((r) => r.id === m.resourceId)?.name} — {m.title}
                  </p>
                  <p className="text-slate-500">
                    {formatDisplayDate(m.startDate)} to {formatDisplayDate(m.endDate)} •{' '}
                    {formatTimeRange(m.startTime, m.endTime)}
                  </p>
                </div>
                <button
                  onClick={() => removeMaintenanceBlock(m.id)}
                  className="text-red-500 hover:text-red-700 p-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Recurring Timetable Blocks */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <h2 className="text-base font-bold">Recurring Academic Timetable Blocks</h2>
          <form onSubmit={handleAddTimetable} className="space-y-3 text-xs">
            <select
              value={tResId}
              onChange={(e) => setTResId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {activeResources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <input
                required
                value={tCode}
                onChange={(e) => setTCode(e.target.value)}
                placeholder="Course Code (BCS501)"
                className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                required
                value={tTitle}
                onChange={(e) => setTTitle(e.target.value)}
                placeholder="Course / Lab Title"
                className="col-span-2 rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={tFaculty}
                onChange={(e) => setTFaculty(e.target.value)}
                placeholder="Faculty Name"
                className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
              <select
                value={tDept}
                onChange={(e) => setTDept(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={tDow}
                onChange={(e) => setTDow(Number(e.target.value))}
                className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              >
                {DAYS.map((day, idx) => (
                  <option key={day} value={idx}>
                    {day}
                  </option>
                ))}
              </select>
              <input
                type="time"
                value={tStart}
                onChange={(e) => setTStart(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
              <input
                type="time"
                value={tEnd}
                onChange={(e) => setTEnd(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Add Weekly Timetable Block
            </button>
          </form>

          <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            {timetable.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
              >
                <div>
                  <p className="font-bold">
                    {t.courseCode} • {t.title}
                  </p>
                  <p className="text-slate-500">
                    {resources.find((r) => r.id === t.resourceId)?.name} • Every{' '}
                    {DAYS[t.dayOfWeek]} ({formatTimeRange(t.startTime, t.endTime)})
                  </p>
                </div>
                <button
                  onClick={() => removeTimetableBlock(t.id)}
                  className="text-red-500 hover:text-red-700 p-1"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const AdminUsersPage: React.FC = () => {
  const { profiles, currentUser, updateUserRoleAdmin, toggleUserActiveAdmin } = useCampus();
  const { showToast } = useToast();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">User Management</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage KSIT student, faculty, and administrator roles and account status.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-card overflow-hidden dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">USN / Employee ID</th>
                <th className="px-4 py-3 font-semibold">Department</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {profiles.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900 dark:text-white">{u.fullName}</p>
                    <p className="text-[11px] text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold">{u.identifier}</td>
                  <td className="px-4 py-3">{u.departmentName}</td>
                  <td className="px-4 py-3">
                    <select
                      disabled={u.id === currentUser?.id}
                      value={u.role}
                      onChange={(e) => {
                        const res = updateUserRoleAdmin(u.id, e.target.value as UserRole);
                        if (res.ok) {
                          showToast({
                            title: 'Role Updated',
                            description: `${u.fullName} is now ${e.target.value}`,
                            variant: 'success',
                          });
                        }
                      }}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs capitalize dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="student">Student</option>
                      <option value="faculty">Faculty</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        u.isActive
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : 'bg-red-50 text-red-700'
                      }`}
                    >
                      <Shield className="h-3 w-3" />
                      {u.isActive ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.id !== currentUser?.id && (
                      <button
                        onClick={() => {
                          const res = toggleUserActiveAdmin(u.id, !u.isActive);
                          if (res.ok) {
                            showToast({
                              title: u.isActive ? 'User Suspended' : 'User Activated',
                              description: u.fullName,
                              variant: 'info',
                            });
                          }
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                          u.isActive
                            ? 'border-red-200 text-red-600 hover:bg-red-50'
                            : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                        }`}
                      >
                        {u.isActive ? (
                          <>
                            <UserX className="h-3 w-3" /> Suspend
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3 w-3" /> Activate
                          </>
                        )}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
