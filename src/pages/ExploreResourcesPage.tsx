import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Clock,
  Filter,
  Heart,
  LayoutGrid,
  List,
  MapPin,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useCampus } from '@/context/CampusContext';
import { EquipmentIcon } from '@/components/ui/CommonUI';
import { DEPARTMENTS, EQUIPMENT_CATALOG, RESOURCE_CATEGORIES } from '@/data/seedData';
import { findNextAvailableSlots, isWindowBlocked } from '@/utils/conflictEngine';
import { formatTime12h, getISTNow, minutesToTime } from '@/utils/time';

export const ExploreResourcesPage: React.FC = () => {
  const { resources, bookings, maintenance, timetable, favourites, toggleFavourite } = useCampus();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const ist = getISTNow();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [department, setDepartment] = useState('');
  const [building, setBuilding] = useState('');
  const [minCapacity, setMinCapacity] = useState<number>(
    Number(searchParams.get('capacity')) || 0
  );
  const [equipmentSlug, setEquipmentSlug] = useState('');
  const [filterDate, setFilterDate] = useState(searchParams.get('date') || ist.dateStr);
  const [filterStart, setFilterStart] = useState(searchParams.get('start') || '');
  const [filterEnd, setFilterEnd] = useState(searchParams.get('end') || '');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available'>(
    searchParams.get('onlyAvailable') === 'true' ? 'available' : 'all'
  );
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showFilters, setShowFilters] = useState(false);

  const buildings = useMemo(
    () => Array.from(new Set(resources.map((r) => r.building))),
    [resources]
  );

  // Current IST slot for live badge when no explicit start/end time filter is selected
  const activeCheckStart = useMemo(() => {
    if (filterStart) return filterStart;
    const m = Math.max(8 * 60, Math.min(17 * 60 + 30, Math.floor(ist.minutesFromMidnight / 30) * 30));
    return minutesToTime(m);
  }, [filterStart, ist.minutesFromMidnight]);

  const activeCheckEnd = useMemo(() => {
    if (filterEnd) return filterEnd;
    const [h, m] = activeCheckStart.split(':').map(Number);
    return minutesToTime(h * 60 + m + 30);
  }, [filterEnd, activeCheckStart]);

  const enrichedResources = useMemo(() => {
    return resources
      .filter((r) => !r.isArchived)
      .map((r) => {
        const block = isWindowBlocked(
          r,
          filterDate,
          activeCheckStart,
          activeCheckEnd,
          bookings,
          maintenance,
          timetable
        );
        const nextSlots = block.blocked
          ? findNextAvailableSlots(r, filterDate, 60, bookings, maintenance, timetable, 1)
          : [];
        return {
          resource: r,
          isAvailable: !block.blocked,
          statusLabel: r.underMaintenance
            ? 'Maintenance'
            : block.blocked
            ? 'Occupied'
            : 'Available',
          nextAvailableLabel: !block.blocked
            ? `Open at ${formatTime12h(activeCheckStart)}`
            : nextSlots[0]?.label || 'Check calendar',
        };
      });
  }, [resources, filterDate, activeCheckStart, activeCheckEnd, bookings, maintenance, timetable]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return enrichedResources.filter(({ resource, isAvailable }) => {
      if (
        q &&
        !resource.name.toLowerCase().includes(q) &&
        !resource.category.toLowerCase().includes(q) &&
        !resource.building.toLowerCase().includes(q) &&
        !resource.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (category && resource.category !== category) return false;
      if (department && resource.departmentName !== department) return false;
      if (building && resource.building !== building) return false;
      if (minCapacity > 0 && resource.capacity < minCapacity) return false;
      if (equipmentSlug && !resource.equipment.some((e) => e.slug === equipmentSlug)) return false;
      if (availabilityFilter === 'available' && !isAvailable) return false;
      return true;
    });
  }, [
    enrichedResources,
    query,
    category,
    department,
    building,
    minCapacity,
    equipmentSlug,
    availabilityFilter,
  ]);

  const clearFilters = () => {
    setQuery('');
    setCategory('');
    setDepartment('');
    setBuilding('');
    setMinCapacity(0);
    setEquipmentSlug('');
    setFilterDate(ist.dateStr);
    setFilterStart('');
    setFilterEnd('');
    setAvailabilityFilter('all');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Explore Campus Resources
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Browse {resources.filter((r) => !r.isArchived).length} demonstration laboratories,
            classrooms, seminar halls, and equipment across KSIT Bengaluru.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowFilters((s) => !s)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Filter className="h-4 w-4" />
            Filters
          </button>
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
            <button
              onClick={() => setViewMode('grid')}
              className={`rounded-lg p-1.5 ${
                viewMode === 'grid'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
              aria-label="Grid view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`rounded-lg p-1.5 ${
                viewMode === 'list'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
              aria-label="List view"
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Search & Category Pills */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by lab name, room code, building, or facility..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCategory('')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              category === ''
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            All Categories
          </button>
          {RESOURCE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat === category ? '' : cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                category === cat
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Expandable Advanced Filter Bar */}
      {showFilters && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Date (IST)
              </label>
              <input
                type="date"
                min={ist.dateStr}
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  From
                </label>
                <input
                  type="time"
                  value={filterStart}
                  onChange={(e) => setFilterStart(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  To
                </label>
                <input
                  type="time"
                  value={filterEnd}
                  onChange={(e) => setFilterEnd(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Minimum Capacity
              </label>
              <input
                type="number"
                min={0}
                value={minCapacity || ''}
                onChange={(e) => setMinCapacity(Number(e.target.value) || 0)}
                placeholder="Any capacity"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Availability
              </label>
              <select
                value={availabilityFilter}
                onChange={(e) => setAvailabilityFilter(e.target.value as 'all' | 'available')}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="all">All Statuses</option>
                <option value="available">Available Only</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Department
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">All Departments</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Building
              </label>
              <select
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">All Buildings</option>
                {buildings.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Required Equipment
              </label>
              <select
                value={equipmentSlug}
                onChange={(e) => setEquipmentSlug(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">Any Equipment</option>
                {Object.values(EQUIPMENT_CATALOG).map((eq) => (
                  <option key={eq.slug} value={eq.slug}>
                    {eq.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                onClick={clearFilters}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                <X className="h-4 w-4" />
                Reset Filters
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>Showing {filtered.length} campus resources</span>
        <span>
          Checking schedule for {filterDate} ({formatTime12h(activeCheckStart)} –{' '}
          {formatTime12h(activeCheckEnd)})
        </span>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            No matching resources found
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Try loosening your capacity, equipment, or availability filters.
          </p>
          <button
            onClick={clearFilters}
            className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Clear All Filters
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map(({ resource, isAvailable, statusLabel, nextAvailableLabel }) => {
            const isFav = favourites.includes(resource.id);
            return (
              <div
                key={resource.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="relative h-44 overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img
                    src={resource.images[0]}
                    alt={resource.name}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-3 top-3 flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-xs backdrop-blur-md ${
                        resource.underMaintenance
                          ? 'bg-slate-900/80 text-slate-200'
                          : isAvailable
                          ? 'bg-emerald-600/90 text-white'
                          : 'bg-red-600/90 text-white'
                      }`}
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      {statusLabel}
                    </span>
                    <button
                      onClick={() => toggleFavourite(resource.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-xs backdrop-blur-md transition hover:scale-105 dark:bg-slate-900/80 dark:text-slate-200"
                      aria-label="Toggle favourite"
                    >
                      <Heart
                        className={`h-4 w-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`}
                      />
                    </button>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      {resource.category}
                    </span>
                    <span className="text-xs font-mono text-slate-400">{resource.roomNumber}</span>
                  </div>

                  <h3 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                    {resource.name}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {resource.building}, {resource.floor}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      Capacity: {resource.capacity}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {resource.equipment.slice(0, 4).map((eq) => (
                      <span
                        key={eq.slug}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        <EquipmentIcon name={eq.iconName} className="h-3 w-3 text-indigo-600 dark:text-indigo-400" />
                        {eq.name}
                      </span>
                    ))}
                  </div>

                  <div className="mt-4 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <Clock className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Next available: {nextAvailableLabel}</span>
                  </div>

                  <div className="mt-5 flex gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <button
                      onClick={() => navigate(`/resources/${resource.id}`)}
                      className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      View Details
                    </button>
                    <button
                      disabled={resource.underMaintenance}
                      onClick={() =>
                        navigate(
                          `/book?resourceId=${resource.id}&date=${filterDate}${
                            filterStart ? `&start=${filterStart}&end=${filterEnd}` : ''
                          }`
                        )
                      }
                      className="flex-1 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Book Now
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(({ resource, isAvailable, statusLabel, nextAvailableLabel }) => {
            const isFav = favourites.includes(resource.id);
            return (
              <div
                key={resource.id}
                className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <img
                    src={resource.images[0]}
                    alt={resource.name}
                    className="h-20 w-28 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          resource.underMaintenance
                            ? 'bg-slate-200 text-slate-700'
                            : isAvailable
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300'
                        }`}
                      >
                        {statusLabel}
                      </span>
                      <span className="text-xs text-slate-500">{resource.category}</span>
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white truncate">
                      {resource.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {resource.building}, {resource.floor} • Cap {resource.capacity} •{' '}
                      {nextAvailableLabel}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    onClick={() => toggleFavourite(resource.id)}
                    className="rounded-xl border border-slate-200 p-2 dark:border-slate-700"
                    aria-label="Toggle favourite"
                  >
                    <Heart
                      className={`h-4 w-4 ${isFav ? 'fill-rose-500 text-rose-500' : 'text-slate-400'}`}
                    />
                  </button>
                  <button
                    onClick={() => navigate(`/resources/${resource.id}`)}
                    className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    Details
                  </button>
                  <button
                    disabled={resource.underMaintenance}
                    onClick={() => navigate(`/book?resourceId=${resource.id}&date=${filterDate}`)}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Book Now
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
