import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, MapPin, ShieldCheck, XCircle } from 'lucide-react';
import { useCampus } from '@/context/CampusContext';
import { CampusLogo } from '@/components/ui/CommonUI';
import { formatDisplayDate, formatTimeRange } from '@/utils/time';

/**
 * Public Privacy-Preserving Booking Verification Portal (/verify/:token)
 * Only exposes sanitized reservation metadata (no personal email, USN, or phone).
 */
export const VerifyPassPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const { verifyBookingToken } = useCampus();

  const result = verifyBookingToken(token || '');

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-slate-950 flex flex-col items-center justify-center p-4">
      <div className="mb-6">
        <CampusLogo />
      </div>

      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-card dark:border-slate-800 dark:bg-slate-900">
        {!result.found ? (
          <div className="text-center space-y-3">
            <XCircle className="mx-auto h-12 w-12 text-red-500" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Invalid Verification Token
            </h1>
            <p className="text-xs text-slate-500">
              No active KSIT CampusSlot booking matches this verification token.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              {result.valid ? (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                  <ShieldCheck className="h-7 w-7" />
                </div>
              )}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Booking Verification
                </p>
                <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                  {result.valid ? 'Verified Active Pass' : `Status: ${result.status}`}
                </h1>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/60">
              <div className="flex justify-between">
                <span className="text-slate-500">Booking Reference</span>
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                  {result.bookingCode}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Resource</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {result.resourceName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Location</span>
                <span className="font-medium flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {result.building} • {result.floor}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date (IST)</span>
                <span className="font-semibold">{formatDisplayDate(result.bookingDate!)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Time Slot</span>
                <span className="font-semibold">
                  {formatTimeRange(result.startTime!, result.endTime!)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Event</span>
                <span className="font-semibold text-right max-w-[180px] truncate">
                  {result.eventName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Department</span>
                <span className="font-medium text-right max-w-[180px] truncate">
                  {result.departmentName}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-center text-slate-400">
              Personal contact details are masked for privacy. Verified via opaque pass token.
            </p>
          </div>
        )}

        <div className="mt-6 text-center">
          <Link
            to="/login"
            className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Return to CampusSlot Portal →
          </Link>
        </div>
      </div>
    </div>
  );
};
