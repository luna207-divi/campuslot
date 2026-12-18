import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, MapPin, Sparkles, Users, Wand2 } from 'lucide-react';
import { useCampus } from '@/context/CampusContext';
import { EQUIPMENT_CATALOG, RESOURCE_CATEGORIES } from '@/data/seedData';
import { parseNaturalLanguageQuery, runSmartFind } from '@/utils/smartFind';
import { addDays, formatTimeRange, getISTNow } from '@/utils/time';
import { ResourceCategory, SmartFindResult } from '@/types';

export const SmartFindPage: React.FC = () => {
  const { resources, bookings, maintenance, timetable } = useCampus();
  const navigate = useNavigate();
  const ist = getISTNow();

  const [nlPrompt, setNlPrompt] = useState(
    'I need a room for 40 people with a projector and Wi-Fi tomorrow between 10 AM and 12 PM.'
  );
  const [participants, setParticipants] = useState(40);
  const [date, setDate] = useState(addDays(ist.dateStr, 1));
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('12:00');
  const [category, setCategory] = useState<ResourceCategory | ''>('');
  const [requiredEquipment, setRequiredEquipment] = useState<string[]>(['projector', 'wifi']);
  const [results, setResults] = useState<SmartFindResult[] | null>(null);

  const handleParsePrompt = () => {
    const parsed = parseNaturalLanguageQuery(nlPrompt);
    const nextParticipants = parsed.participants ?? participants;
    const nextDate = parsed.date ?? date;
    const nextStart = parsed.startTime ?? startTime;
    const nextEnd = parsed.endTime ?? endTime;
    const nextEq = parsed.requiredEquipment ?? requiredEquipment;
    const nextCat = parsed.category ?? '';

    setParticipants(nextParticipants);
    setDate(nextDate);
    setStartTime(nextStart);
    setEndTime(nextEnd);
    setRequiredEquipment(nextEq);
    setCategory(nextCat);

    const matched = runSmartFind(
      {
        participants: nextParticipants,
        date: nextDate,
        startTime: nextStart,
        endTime: nextEnd,
        requiredEquipment: nextEq,
        category: nextCat,
      },
      resources,
      bookings,
      maintenance,
      timetable
    );
    setResults(matched);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const matched = runSmartFind(
      { participants, date, startTime, endTime, requiredEquipment, category },
      resources,
      bookings,
      maintenance,
      timetable
    );
    setResults(matched);
  };

  const toggleEq = (slug: string) => {
    setRequiredEquipment((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
          <Sparkles className="h-3.5 w-3.5" />
          Rule-Based Smart Resource Matcher
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Smart Find
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Describe what you need in plain English or fill your constraints—Smart Find ranks the
          top 3 available KSIT spaces instantly.
        </p>
      </div>

      {/* Natural Language Quick Input */}
      <div className="rounded-2xl border border-indigo-200/80 bg-white p-5 shadow-card dark:border-indigo-500/30 dark:bg-slate-900">
        <label className="block text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-2">
          Describe your requirement
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={nlPrompt}
            onChange={(e) => setNlPrompt(e.target.value)}
            placeholder="e.g., I need a room for 40 people with a projector and Wi-Fi tomorrow between 10 AM and 12 PM."
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <button
            type="button"
            onClick={handleParsePrompt}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 whitespace-nowrap"
          >
            <Wand2 className="h-4 w-4" />
            Smart Match
          </button>
        </div>
      </div>

      {/* Structured Criteria Form */}
      <form
        onSubmit={handleFormSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-5"
      >
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Refine Requirements
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Participants
            </label>
            <input
              type="number"
              min={1}
              max={500}
              value={participants}
              onChange={(e) => setParticipants(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Date (IST)
            </label>
            <input
              type="date"
              min={ist.dateStr}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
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
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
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
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Preferred Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ResourceCategory | '')}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Any Suitable Space</option>
              {RESOURCE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
            Required Equipment
          </label>
          <div className="flex flex-wrap gap-2">
            {Object.values(EQUIPMENT_CATALOG).map((eq) => {
              const selected = requiredEquipment.includes(eq.slug);
              return (
                <button
                  key={eq.slug}
                  type="button"
                  onClick={() => toggleEq(eq.slug)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    selected
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {eq.name}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-700"
        >
          Find Best 3 Matches
        </button>
      </form>

      {/* Recommendations */}
      {results !== null && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Recommended Resources ({results.length})
          </h2>
          {results.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-sm font-semibold">No available resources match all constraints.</p>
              <p className="mt-1 text-xs text-slate-500">
                Try adjusting the time window, date, or reducing required capacity.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {results.map((item, idx) => (
                <div
                  key={item.resource.id}
                  className={`flex flex-col rounded-2xl border bg-white p-5 shadow-card dark:bg-slate-900 ${
                    idx === 0
                      ? 'border-indigo-500 ring-2 ring-indigo-500/15'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      {item.score}% Match
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      {item.resource.roomNumber}
                    </span>
                  </div>
                  <img
                    src={item.resource.images[0]}
                    alt={item.resource.name}
                    className="h-36 w-full rounded-xl object-cover"
                  />
                  <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                    {item.matchLabel}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 flex-1">
                    {item.explanation}
                  </p>
                  <div className="mt-3 flex items-center gap-3 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {item.resource.building}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" /> Cap {item.resource.capacity}
                    </span>
                  </div>
                  <button
                    onClick={() =>
                      navigate(
                        `/book?resourceId=${item.resource.id}&date=${date}&start=${startTime}&end=${endTime}&participants=${participants}`
                      )
                    }
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Book for {formatTimeRange(startTime, endTime)}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
