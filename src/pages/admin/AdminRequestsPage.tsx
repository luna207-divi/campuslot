import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Eye, Search, Trash2, X, XCircle } from 'lucide-react';
import { useCampus } from '@/context/CampusContext';
import { useToast } from '@/context/ToastContext';
import { Booking, BookingStatus } from '@/types';
import { BookingStatusBadge, ConfirmDialog } from '@/components/ui/CommonUI';
import { formatDisplayDate, formatTimeRange } from '@/utils/time';

export const AdminRequestsPage: React.FC = () => {
  const {
    bookings,
    resources,
    approveBooking,
    rejectBooking,
    suggestAlternativeTime,
    cancelBooking,
  } = useCampus();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [search, setSearch] = useState('');
  const [detailTarget, setDetailTarget] = useState<Booking | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Booking | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [suggestTarget, setSuggestTarget] = useState<Booking | null>(null);
  const [suggestionText, setSuggestionText] = useState('');
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings
      .filter((b) => {
        if (statusFilter !== 'all' && b.status !== statusFilter) return false;
        if (q) {
          const resName = resources.find((r) => r.id === b.resourceId)?.name.toLowerCase() || '';
          return (
            b.bookingCode.toLowerCase().includes(q) ||
            b.userName.toLowerCase().includes(q) ||
            b.eventName.toLowerCase().includes(q) ||
            resName.includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [bookings, resources, statusFilter, search]);

  const handleApprove = (b: Booking) => {
    const res = approveBooking(b.id);
    if (res.ok) {
      showToast({
        title: `Approved ${b.bookingCode}`,
        description: `${b.userName} has been notified with a QR digital pass.`,
        variant: 'success',
      });
    } else {
      showToast({ title: 'Approval Failed', description: res.error, variant: 'error' });
    }
  };

  const handleRejectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const res = rejectBooking(rejectTarget.id, rejectReason);
    if (res.ok) {
      showToast({
        title: `Rejected ${rejectTarget.bookingCode}`,
        description: 'Applicant notified.',
        variant: 'info',
      });
      setRejectTarget(null);
      setRejectReason('');
    }
  };

  const handleSuggestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!suggestTarget) return;
    const res = suggestAlternativeTime(suggestTarget.id, suggestionText);
    if (res.ok) {
      showToast({
        title: 'Alternative Suggested',
        description: `Sent suggestion to ${suggestTarget.userName}.`,
        variant: 'success',
      });
      setSuggestTarget(null);
      setSuggestionText('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Booking Requests Queue
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Review, approve, reject with feedback, or suggest alternative slots for campus requests.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['all', 'pending', 'approved', 'rejected', 'completed', 'cancelled'] as const).map(
            (st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize ${
                  statusFilter === st
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {st}
              </button>
            )
          )}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, user, event, resource..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-card overflow-hidden dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
              <tr>
                <th className="px-4 py-3 font-semibold">Booking ID</th>
                <th className="px-4 py-3 font-semibold">Applicant</th>
                <th className="px-4 py-3 font-semibold">Resource</th>
                <th className="px-4 py-3 font-semibold">Date & Time (IST)</th>
                <th className="px-4 py-3 font-semibold">Purpose</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((b) => {
                const res = resources.find((r) => r.id === b.resourceId);
                return (
                  <tr key={b.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {b.bookingCode}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900 dark:text-white">{b.userName}</p>
                      <p className="text-[11px] text-slate-500">
                        {b.userIdentifier} • {b.departmentName}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-medium">{res?.name}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p>{formatDisplayDate(b.bookingDate)}</p>
                      <p className="text-[11px] text-slate-500">
                        {formatTimeRange(b.startTime, b.endTime)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{b.eventName}</p>
                      <p className="text-[11px] text-slate-500">
                        {b.purpose} • {b.participants} pax
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <BookingStatusBadge status={b.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        onClick={() => setDetailTarget(b)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold dark:border-slate-700"
                      >
                        <Eye className="h-3 w-3" />
                        View
                      </button>
                      {b.status === 'pending' && (
                        <>
                          <button
                            onClick={() => handleApprove(b)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Approve
                          </button>
                          <button
                            onClick={() => setRejectTarget(b)}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
                          >
                            <XCircle className="h-3 w-3" />
                            Reject
                          </button>
                          <button
                            onClick={() => {
                              setSuggestTarget(b);
                              setSuggestionText('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
                          >
                            <Clock className="h-3 w-3" />
                            Suggest Time
                          </button>
                        </>
                      )}
                      {(b.status === 'pending' || b.status === 'approved') && (
                        <button
                          onClick={() => setCancelTarget(b)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 dark:border-red-500/30"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reject Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleRejectSubmit}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <h3 className="text-base font-bold">Reject {rejectTarget.bookingCode}</h3>
            <textarea
              required
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain why this booking cannot be approved..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Reject Request
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Suggest Alternative Modal */}
      {suggestTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSuggestSubmit}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <h3 className="text-base font-bold">
              Suggest Alternative Time ({suggestTarget.bookingCode})
            </h3>
            <input
              required
              type="text"
              value={suggestionText}
              onChange={(e) => setSuggestionText(e.target.value)}
              placeholder="e.g., Tomorrow 2:00 PM – 4:00 PM or Classroom A-102"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSuggestTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Send Suggestion
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Detail Modal */}
      {detailTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">{detailTarget.bookingCode} Details</h3>
              <button onClick={() => setDetailTarget(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <p>
              <strong>Applicant:</strong> {detailTarget.userName} ({detailTarget.userIdentifier})
            </p>
            <p>
              <strong>Event:</strong> {detailTarget.eventName} ({detailTarget.purpose})
            </p>
            <p>
              <strong>Additional Equipment:</strong>{' '}
              {detailTarget.additionalEquipment.join(', ') || 'None'}
            </p>
            {detailTarget.specialRequirements && (
              <p>
                <strong>Notes:</strong> {detailTarget.specialRequirements}
              </p>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Approved/Pending Booking?"
        description={`Are you sure you want to cancel ${cancelTarget?.bookingCode}?`}
        confirmLabel="Cancel Booking"
        destructive
        onConfirm={() => {
          if (cancelTarget) {
            cancelBooking(cancelTarget.id, 'Cancelled by administrator');
            showToast({ title: `Booking ${cancelTarget.bookingCode} cancelled`, variant: 'info' });
          }
          setCancelTarget(null);
        }}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
};
