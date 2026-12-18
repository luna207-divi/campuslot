import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useCampus } from '@/context/CampusContext';
import { useToast } from '@/context/ToastContext';
import { Booking, BookingPurpose } from '@/types';
import { formatDisplayDate, formatTimeRange, getDurationLabel, getISTNow } from '@/utils/time';

const PURPOSES: BookingPurpose[] = [
  'Academic Session',
  'Project Work',
  'Club Activity',
  'Workshop',
  'Seminar',
  'Meeting',
  'Practice Session',
  'Other',
];

const EXTRA_EQUIPMENT_OPTIONS = [
  'Portable Projector',
  'Wireless Microphones',
  'HDMI / USB-C Adapter',
  'Extension Power Strip',
  'Whiteboard Markers',
  'ESP32 / IoT Dev Kits',
];

export const BookResourcePage: React.FC = () => {
  const { currentUser, resources, checkConflict, createBooking } = useCampus();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const ist = getISTNow();

  const activeResources = useMemo(
    () => resources.filter((r) => !r.isArchived && !r.underMaintenance),
    [resources]
  );

  const initialResId = searchParams.get('resourceId') || activeResources[0]?.id || '';
  const initialDate = searchParams.get('date') || ist.dateStr;
  const initialStart = searchParams.get('start') || '10:00';
  const initialEnd = searchParams.get('end') || '12:00';
  const initialParticipants = Number(searchParams.get('participants')) || 10;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(searchParams.get('resourceId') ? 2 : 1);
  const [resourceId, setResourceId] = useState(initialResId);
  const [bookingDate, setBookingDate] = useState(initialDate);
  const [startTime, setStartTime] = useState(initialStart);
  const [endTime, setEndTime] = useState(initialEnd);
  const [participants, setParticipants] = useState(initialParticipants);
  const [purpose, setPurpose] = useState<BookingPurpose>(
    currentUser?.role === 'faculty' ? 'Academic Session' : 'Project Work'
  );
  const [eventName, setEventName] = useState('');
  const [facultyCoordinator, setFacultyCoordinator] = useState('');
  const [additionalEquipment, setAdditionalEquipment] = useState<string[]>([]);
  const [specialRequirements, setSpecialRequirements] = useState('');
  const [agreedGuidelines, setAgreedGuidelines] = useState(false);
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceWeeks, setRecurrenceWeeks] = useState(2);

  const [submittedBooking, setSubmittedBooking] = useState<Booking | null>(null);

  const selectedResource = resources.find((r) => r.id === resourceId);

  const conflictAnalysis = useMemo(() => {
    if (!resourceId) return null;
    return checkConflict(resourceId, bookingDate, startTime, endTime, participants);
  }, [resourceId, bookingDate, startTime, endTime, participants, checkConflict]);

  const toggleExtraEq = (item: string) => {
    setAdditionalEquipment((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const handleConfirmSubmit = () => {
    const res = createBooking({
      resourceId,
      bookingDate,
      startTime,
      endTime,
      participants,
      purpose,
      eventName,
      facultyCoordinator,
      additionalEquipment,
      specialRequirements,
      agreedGuidelines,
      isRecurring,
      recurrenceWeeks,
    });

    if (!res.ok || !res.booking) {
      showToast({
        title: 'Booking Blocked',
        description: res.error || 'Conflict detected. Review alternatives.',
        variant: 'error',
      });
      setStep(2);
      return;
    }

    setSubmittedBooking(res.booking);
    showToast({
      title: `Booking Submitted (${res.booking.bookingCode})`,
      description: 'Status set to Pending Approval. Administrator notified.',
      variant: 'success',
    });
  };

  if (submittedBooking) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="mx-auto max-w-xl rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-card dark:border-emerald-500/30 dark:bg-slate-900"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400"
        >
          <CheckCircle2 className="h-9 w-9" />
        </motion.div>
        <h1 className="mt-5 text-2xl font-bold text-slate-900 dark:text-white">
          Booking Request Submitted!
        </h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Your request has been logged with status{' '}
          <span className="font-semibold text-amber-600">Pending Approval</span> and the Campus
          Administrator has been notified.
        </p>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-xs space-y-2 dark:border-slate-800 dark:bg-slate-800/60">
          <div className="flex justify-between">
            <span className="text-slate-500">Booking ID</span>
            <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
              {submittedBooking.bookingCode}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Resource</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {selectedResource?.name}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Date & Time (IST)</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatDisplayDate(submittedBooking.bookingDate)} •{' '}
              {formatTimeRange(submittedBooking.startTime, submittedBooking.endTime)}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={() => navigate('/bookings')}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <CalendarCheck2 className="h-4 w-4" />
            Track Booking
          </button>
          <button
            onClick={() => navigate('/dashboard')}
            className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            Back to Dashboard
          </button>
        </div>
      </motion.div>
    );
  }

  const steps = [
    { num: 1, title: 'Select Resource' },
    { num: 2, title: 'Date & Time' },
    { num: 3, title: 'Booking Details' },
    { num: 4, title: 'Review & Confirm' },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          New Resource Reservation
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Complete the 4-step workflow with real-time smart conflict verification.
        </p>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-card dark:border-slate-800 dark:bg-slate-900">
        {steps.map((s) => {
          const active = step === s.num;
          const done = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                if (s.num < step) setStep(s.num as 1 | 2 | 3 | 4);
              }}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-left transition ${
                active
                  ? 'bg-indigo-600 text-white'
                  : done
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'text-slate-500'
              }`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                  active
                    ? 'bg-white/20 text-white'
                    : done
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : s.num}
              </span>
              <span className="text-xs font-semibold truncate">{s.title}</span>
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
        {/* STEP 1 */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Step 1 — Select Campus Resource
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
              {activeResources.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setResourceId(r.id)}
                  className={`flex items-center gap-3.5 rounded-xl border p-3 text-left transition ${
                    resourceId === r.id
                      ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-500/20 dark:bg-indigo-500/15'
                      : 'border-slate-200 hover:border-indigo-300 dark:border-slate-800'
                  }`}
                >
                  <img
                    src={r.images[0]}
                    alt={r.name}
                    className="h-14 w-16 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {r.name}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {r.building} • Cap {r.capacity}
                    </p>
                  </div>
                </button>
              ))}
            </div>
            <div className="flex justify-end pt-3">
              <button
                type="button"
                disabled={!resourceId}
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Next: Date & Time
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="space-y-5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Step 2 — Select Date, Time & Capacity ({selectedResource?.name})
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Booking Date (IST)
                </label>
                <input
                  type="date"
                  min={ist.dateStr}
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Start Time
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  End Time
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Participants (Max {selectedResource?.capacity})
                </label>
                <input
                  type="number"
                  min={1}
                  value={participants}
                  onChange={(e) => setParticipants(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            {/* Smart Conflict Detection Result */}
            {conflictAnalysis?.hasConflict ? (
              <div className="rounded-2xl border border-red-200 bg-red-50/70 p-5 space-y-4 dark:border-red-500/30 dark:bg-red-500/10">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-red-800 dark:text-red-300">
                      Scheduling Conflict Detected
                    </p>
                    <p className="text-xs text-red-700 dark:text-red-200 mt-0.5">
                      {conflictAnalysis.reason}
                    </p>
                  </div>
                </div>

                {/* Next 3 Available Slots */}
                {conflictAnalysis.nextAvailableSlots.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2 flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-indigo-600" />
                      Next Available Time Slots (Click to apply):
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {conflictAnalysis.nextAvailableSlots.map((slot, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            setBookingDate(slot.date);
                            setStartTime(slot.startTime);
                            setEndTime(slot.endTime);
                          }}
                          className="rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/40 dark:bg-slate-900 dark:text-indigo-300"
                        >
                          {slot.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Similar Available Resources */}
                {conflictAnalysis.similarResources.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2 flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                      Similar Available Resources at this Time:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {conflictAnalysis.similarResources.map((alt) => (
                        <button
                          key={alt.id}
                          type="button"
                          onClick={() => setResourceId(alt.id)}
                          className="rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/40 dark:bg-slate-900 dark:text-emerald-300"
                        >
                          Switch to {alt.name} (Cap {alt.capacity})
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Alternative Dates */}
                {conflictAnalysis.alternativeDates.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                      Alternative Open Dates (Same Time):
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {conflictAnalysis.alternativeDates.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setBookingDate(d)}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          {formatDisplayDate(d)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                <span>
                  Slot verified! {selectedResource?.name} is open on{' '}
                  {formatDisplayDate(bookingDate)} from {formatTimeRange(startTime, endTime)} (
                  {getDurationLabel(startTime, endTime)}).
                </span>
              </div>
            )}

            <div className="flex justify-between pt-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <button
                type="button"
                disabled={Boolean(conflictAnalysis?.hasConflict)}
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Next: Booking Details
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Step 3 — Enter Booking Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
              <div>
                <p className="text-[11px] text-slate-500">Applicant Name</p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {currentUser?.fullName}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">USN / Employee ID</p>
                <p className="text-sm font-mono font-semibold text-slate-900 dark:text-white">
                  {currentUser?.identifier}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Department</p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {currentUser?.departmentName}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Purpose of Booking *
                </label>
                <select
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value as BookingPurpose)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {PURPOSES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Event or Activity Name *
                </label>
                <input
                  type="text"
                  required
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  placeholder="e.g., IoT Sensor Prototype Testing"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Faculty Coordinator (if applicable)
              </label>
              <input
                type="text"
                value={facultyCoordinator}
                onChange={(e) => setFacultyCoordinator(e.target.value)}
                placeholder="e.g., Dr. Karthik Shetty"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Additional Equipment Required
              </label>
              <div className="flex flex-wrap gap-2">
                {EXTRA_EQUIPMENT_OPTIONS.map((item) => {
                  const selected = additionalEquipment.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleExtraEq(item)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-medium ${
                        selected
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                          : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            {currentUser?.role === 'faculty' && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 dark:border-indigo-500/30 dark:bg-indigo-500/10">
                <label className="flex items-center gap-2.5 text-sm font-semibold text-indigo-900 dark:text-indigo-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isRecurring}
                    onChange={(e) => setIsRecurring(e.target.checked)}
                    className="h-4 w-4 rounded text-indigo-600"
                  />
                  <RefreshCw className="h-4 w-4" />
                  Schedule Recurring Weekly Academic Session
                </label>
                {isRecurring && (
                  <div className="mt-3 flex items-center gap-3 text-xs">
                    <span>Repeat weekly for</span>
                    <select
                      value={recurrenceWeeks}
                      onChange={(e) => setRecurrenceWeeks(Number(e.target.value))}
                      className="rounded-lg border border-indigo-200 px-2.5 py-1 dark:bg-slate-800"
                    >
                      {[2, 3, 4, 5, 6].map((w) => (
                        <option key={w} value={w}>
                          {w} consecutive weeks
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Special Requirements / Notes
              </label>
              <textarea
                rows={2}
                value={specialRequirements}
                onChange={(e) => setSpecialRequirements(e.target.value)}
                placeholder="Any specific seating layout, software tools, or AV instructions..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={agreedGuidelines}
                onChange={(e) => setAgreedGuidelines(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded text-indigo-600"
              />
              <span>
                I confirm that all participants will adhere to KSIT campus resource usage
                guidelines and restore the facility on time.
              </span>
            </label>

            <div className="flex justify-between pt-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <button
                type="button"
                disabled={!eventName.trim() || !agreedGuidelines}
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Next: Review Summary
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4 */}
        {step === 4 && (
          <div className="space-y-5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Step 4 — Review & Confirm Reservation
            </h2>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3 text-sm dark:border-slate-800 dark:bg-slate-800/50">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-slate-500">Resource</p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {selectedResource?.name} ({selectedResource?.roomNumber})
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Location</p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {selectedResource?.building}, {selectedResource?.floor}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Date & Time (IST)</p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {formatDisplayDate(bookingDate)} • {formatTimeRange(startTime, endTime)} (
                    {getDurationLabel(startTime, endTime)})
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Participants</p>
                  <p className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-indigo-600" />
                    {participants} attendees
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Event / Activity</p>
                  <p className="font-semibold text-slate-900 dark:text-white">{eventName}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Purpose</p>
                  <p className="font-semibold text-slate-900 dark:text-white">{purpose}</p>
                </div>
              </div>
              {additionalEquipment.length > 0 && (
                <div>
                  <p className="text-xs text-slate-500">Additional Equipment</p>
                  <p className="font-medium text-slate-800 dark:text-slate-200">
                    {additionalEquipment.join(', ')}
                  </p>
                </div>
              )}
              {isRecurring && (
                <p className="text-xs font-semibold text-indigo-600">
                  Recurring weekly reservation for {recurrenceWeeks} consecutive weeks.
                </p>
              )}
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                <ArrowLeft className="h-4 w-4" />
                Edit Details
              </button>
              <button
                type="button"
                onClick={handleConfirmSubmit}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                Confirm & Submit Request
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
