import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  CalendarPlus,
  Check,
  Download,
  ExternalLink,
  Eye,
  QrCode,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useCampus } from '@/context/CampusContext';
import { useToast } from '@/context/ToastContext';
import { Booking, BookingStatus } from '@/types';
import { BookingStatusBadge, ConfirmDialog } from '@/components/ui/CommonUI';
import { downloadBookingPassPDF } from '@/utils/pdfPass';
import { downloadICSFile } from '@/utils/icsCalendar';
import { formatDisplayDate, formatTimeRange, getDurationLabel, getISTNow } from '@/utils/time';

const TABS: Array<{ key: 'all' | BookingStatus; label: string }> = [
  { key: 'all', label: 'All Bookings' },
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'expired', label: 'Expired' },
];

const ProgressTracker: React.FC<{ status: BookingStatus }> = ({ status }) => {
  const stages = ['Request Submitted', 'Under Review', 'Approved', 'Completed'];
  const activeIdx =
    status === 'pending'
      ? 1
      : status === 'approved'
      ? 2
      : status === 'completed'
      ? 3
      : 0;

  if (status === 'rejected' || status === 'cancelled' || status === 'expired') {
    return (
      <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
        Lifecycle closed with status: <span className="font-semibold capitalize">{status}</span>
      </div>
    );
  }

  return (
    <div className="mt-4 grid grid-cols-4 gap-2">
      {stages.map((label, i) => {
        const done = i <= activeIdx;
        return (
          <div key={label} className="flex flex-col gap-1.5">
            <div
              className={`h-1.5 rounded-full ${
                done ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'
              }`}
            />
            <span
              className={`text-[10px] font-medium flex items-center gap-1 ${
                done ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-400'
              }`}
            >
              {done && <Check className="h-3 w-3 shrink-0" />}
              <span className="truncate">{label}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
};

export const MyBookingsPage: React.FC = () => {
  const { currentUser, bookings, resources, cancelBooking, rescheduleBooking } = useCampus();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const ist = getISTNow();

  const initialTab = (searchParams.get('tab') as 'all' | BookingStatus) || 'all';
  const [activeTab, setActiveTab] = useState<'all' | BookingStatus>(initialTab);
  const [passBooking, setPassBooking] = useState<Booking | null>(null);
  const [detailBooking, setDetailBooking] = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(null);
  const [newDate, setNewDate] = useState(ist.dateStr);
  const [newStart, setNewStart] = useState('10:00');
  const [newEnd, setNewEnd] = useState('11:00');

  const myBookings = useMemo(
    () =>
      bookings
        .filter((b) => b.userId === currentUser?.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [bookings, currentUser?.id]
  );

  const visibleBookings = useMemo(() => {
    if (activeTab === 'all') return myBookings;
    return myBookings.filter((b) => b.status === activeTab);
  }, [myBookings, activeTab]);

  const handleConfirmCancel = () => {
    if (!cancelTarget) return;
    const res = cancelBooking(cancelTarget.id, 'Cancelled by user');
    if (res.ok) {
      showToast({
        title: `Booking ${cancelTarget.bookingCode} cancelled`,
        description: 'The reserved time slot is now open for others.',
        variant: 'info',
      });
    } else {
      showToast({ title: 'Unable to cancel', description: res.error, variant: 'error' });
    }
    setCancelTarget(null);
  };

  const handleRescheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    const res = rescheduleBooking(rescheduleTarget.id, newDate, newStart, newEnd);
    if (!res.ok) {
      showToast({
        title: 'Reschedule conflict',
        description: res.error || 'Selected time slot is unavailable.',
        variant: 'error',
      });
      return;
    }
    showToast({
      title: `Booking ${rescheduleTarget.bookingCode} rescheduled`,
      description: 'Submitted for administrator re-approval.',
      variant: 'success',
    });
    setRescheduleTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track live reservation approvals, download QR passes, or reschedule upcoming slots.
          </p>
        </div>
        <button
          onClick={() => navigate('/book')}
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          + New Booking
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {TABS.map((t) => {
          const count =
            t.key === 'all'
              ? myBookings.length
              : myBookings.filter((b) => b.status === t.key).length;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === t.key
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-300'
              }`}
            >
              {t.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Bookings List */}
      {visibleBookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            No bookings in this view
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Explore campus laboratories or seminar halls to place a reservation.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleBookings.map((b) => {
            const res = resources.find((r) => r.id === b.resourceId);
            const canModify = b.status === 'pending' || b.status === 'approved';
            return (
              <div
                key={b.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <img
                      src={res?.images[0] || '/images/classroom.jpg'}
                      alt={res?.name}
                      className="h-20 w-24 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-mono font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                          {b.bookingCode}
                        </span>
                        <BookingStatusBadge status={b.status} />
                        {b.isRecurring && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {b.recurrenceRule}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-white">
                        {b.eventName}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {res?.name} • {res?.building} ({res?.roomNumber})
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {formatDisplayDate(b.bookingDate)} • {formatTimeRange(b.startTime, b.endTime)}{' '}
                        ({getDurationLabel(b.startTime, b.endTime)}) • {b.purpose}
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      onClick={() => setDetailBooking(b)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Details
                    </button>

                    {b.status === 'approved' && (
                      <>
                        <button
                          onClick={() => setPassBooking(b)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          Digital Pass
                        </button>
                        <button
                          onClick={() => downloadICSFile(b, res)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                          title="Add to Calendar"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                          Add to Cal
                        </button>
                      </>
                    )}

                    {canModify && (
                      <>
                        <button
                          onClick={() => {
                            setRescheduleTarget(b);
                            setNewDate(b.bookingDate);
                            setNewStart(b.startTime);
                            setNewEnd(b.endTime);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Reschedule
                        </button>
                        <button
                          onClick={() => setCancelTarget(b)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {b.status === 'rejected' && b.rejectionReason && (
                  <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300">
                    <strong>Rejection Reason:</strong> {b.rejectionReason}
                  </div>
                )}

                {b.suggestedAlternative && (
                  <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs text-indigo-800 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-200">
                    <strong>Admin Suggested Alternative:</strong> {b.suggestedAlternative}
                  </div>
                )}

                <ProgressTracker status={b.status} />
              </div>
            );
          })}
        </div>
      )}

      {/* Digital QR Booking Pass Modal */}
      {passBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between bg-indigo-600 px-6 py-4 text-white">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-indigo-200">
                  KSIT Digital Entry Pass
                </p>
                <h3 className="text-lg font-bold">{passBooking.bookingCode}</h3>
              </div>
              <button
                onClick={() => setPassBooking(null)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/15"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-center">
              <div className="mx-auto inline-flex rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <QRCodeSVG
                  value={`${window.location.origin}/verify/${
                    passBooking.verificationToken || passBooking.bookingCode
                  }`}
                  size={168}
                  level="M"
                />
              </div>

              <div className="rounded-xl bg-slate-50 p-4 text-left text-xs space-y-1.5 dark:bg-slate-800/70">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {resources.find((r) => r.id === passBooking.resourceId)?.name}
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  Event: {passBooking.eventName}
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  Date: {formatDisplayDate(passBooking.bookingDate)}
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  Time: {formatTimeRange(passBooking.startTime, passBooking.endTime)}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  onClick={() =>
                    downloadBookingPassPDF(
                      passBooking,
                      resources.find((r) => r.id === passBooking.resourceId)
                    )
                  }
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Download className="h-4 w-4" />
                  Download PDF
                </button>
                <button
                  onClick={() => {
                    const token = passBooking.verificationToken || passBooking.bookingCode;
                    setPassBooking(null);
                    navigate(`/verify/${token}`);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  <ExternalLink className="h-4 w-4" />
                  Verify Page
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {detailBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">
                Booking {detailBooking.bookingCode}
              </h3>
              <button onClick={() => setDetailBooking(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <p>
                <strong>Resource:</strong>{' '}
                {resources.find((r) => r.id === detailBooking.resourceId)?.name}
              </p>
              <p>
                <strong>Event:</strong> {detailBooking.eventName} ({detailBooking.purpose})
              </p>
              <p>
                <strong>Participants:</strong> {detailBooking.participants}
              </p>
              {detailBooking.facultyCoordinator && (
                <p>
                  <strong>Faculty Coordinator:</strong> {detailBooking.facultyCoordinator}
                </p>
              )}
              {detailBooking.specialRequirements && (
                <p>
                  <strong>Special Requirements:</strong> {detailBooking.specialRequirements}
                </p>
              )}
            </div>
            <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
              <p className="text-xs font-semibold mb-2">Audit History</p>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {detailBooking.history.map((h) => (
                  <div key={h.id} className="rounded-lg bg-slate-50 p-2 text-[11px] dark:bg-slate-800">
                    <span className="font-semibold capitalize">{h.newStatus}</span> by{' '}
                    {h.changedByName}
                    {h.note ? ` — ${h.note}` : ''}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleRescheduleSubmit}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                Reschedule {rescheduleTarget.bookingCode}
              </h3>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">New Date (IST)</label>
              <input
                type="date"
                min={ist.dateStr}
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Start Time</label>
                <input
                  type="time"
                  value={newStart}
                  onChange={(e) => setNewStart(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">End Time</label>
                <input
                  type="time"
                  value={newEnd}
                  onChange={(e) => setNewEnd(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Confirm Reschedule
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Booking?"
        description={`Are you sure you want to cancel ${cancelTarget?.bookingCode}? This will immediately release the reserved time slot.`}
        confirmLabel="Yes, Cancel Booking"
        destructive
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
};
