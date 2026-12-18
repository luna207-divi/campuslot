import React, { useState } from 'react';
import { Archive, Edit3, Plus, RotateCcw, Upload, Wrench, X } from 'lucide-react';
import { useCampus } from '@/context/CampusContext';
import { useToast } from '@/context/ToastContext';
import { DEPARTMENTS, EQUIPMENT_CATALOG, RESOURCE_CATEGORIES } from '@/data/seedData';
import { Resource, ResourceCategory } from '@/types';
import { ConfirmDialog } from '@/components/ui/CommonUI';
import { isSupabaseConfigured } from '@/services/supabaseClient';
import { uploadResourceImageToStorage } from '@/services/campusService';

export const AdminResourcesPage: React.FC = () => {
  const {
    resources,
    addResource,
    updateResource,
    archiveResource,
    toggleResourceMaintenance,
  } = useCampus();
  const { showToast } = useToast();

  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Resource | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Resource | null>(null);

  // Form state
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ResourceCategory>('Computer Laboratories');
  const [description, setDescription] = useState('');
  const [building, setBuilding] = useState('Academic Block A');
  const [floor, setFloor] = useState('2nd Floor');
  const [roomNumber, setRoomNumber] = useState('A-205');
  const [capacity, setCapacity] = useState(40);
  const [departmentName, setDepartmentName] = useState(DEPARTMENTS[0]);
  const [coordinatorName, setCoordinatorName] = useState('Dr. Ananya Rao');
  const [coordinatorEmail, setCoordinatorEmail] = useState('ananya.rao@ksit.edu.in');
  const [openTime, setOpenTime] = useState('08:00');
  const [closeTime, setCloseTime] = useState('18:00');
  const [imageUrl, setImageUrl] = useState('/images/computer-lab.jpg');
  const [selectedEq, setSelectedEq] = useState<string[]>(['wifi', 'projector']);

  const openCreateModal = () => {
    setEditing(null);
    setCode(`RES-${resources.length + 1}`);
    setName('');
    setCategory('Computer Laboratories');
    setDescription('');
    setBuilding('Academic Block A');
    setFloor('2nd Floor');
    setRoomNumber('');
    setCapacity(40);
    setDepartmentName(DEPARTMENTS[0]);
    setCoordinatorName('Dr. Ananya Rao');
    setCoordinatorEmail('ananya.rao@ksit.edu.in');
    setOpenTime('08:00');
    setCloseTime('18:00');
    setImageUrl('/images/computer-lab.jpg');
    setSelectedEq(['wifi', 'projector']);
    setModalOpen(true);
  };

  const openEditModal = (r: Resource) => {
    setEditing(r);
    setCode(r.code);
    setName(r.name);
    setCategory(r.category);
    setDescription(r.description);
    setBuilding(r.building);
    setFloor(r.floor);
    setRoomNumber(r.roomNumber);
    setCapacity(r.capacity);
    setDepartmentName(r.departmentName);
    setCoordinatorName(r.coordinatorName);
    setCoordinatorEmail(r.coordinatorEmail);
    setOpenTime(r.openTime);
    setCloseTime(r.closeTime);
    setImageUrl(r.images[0] || '/images/classroom.jpg');
    setSelectedEq(r.equipment.map((e) => e.slug));
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (isSupabaseConfigured) {
      const publicUrl = await uploadResourceImageToStorage(file);
      if (publicUrl) {
        setImageUrl(publicUrl);
        return;
      }
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const equipmentList = selectedEq
      .filter((slug) => EQUIPMENT_CATALOG[slug])
      .map((slug) => ({ ...EQUIPMENT_CATALOG[slug] }));

    if (editing) {
      updateResource(editing.id, {
        code,
        name,
        category,
        description,
        building,
        floor,
        roomNumber,
        capacity,
        departmentName,
        coordinatorName,
        coordinatorEmail,
        openTime,
        closeTime,
        images: [imageUrl, ...editing.images.slice(1)],
        equipment: equipmentList,
      });
      showToast({ title: 'Resource Updated', description: name, variant: 'success' });
    } else {
      addResource({
        code,
        name,
        category,
        description: description || `${name} at ${building}, KSIT Bengaluru.`,
        building,
        floor,
        roomNumber,
        capacity,
        departmentName,
        coordinatorName,
        coordinatorEmail,
        openTime,
        closeTime,
        slotDurationMinutes: 30,
        images: [imageUrl],
        equipment: equipmentList,
        facilities: ['High-Speed Wi-Fi', 'Power Backup'],
        guidelines: ['Follow KSIT campus resource usage policies.'],
        isArchived: false,
        underMaintenance: false,
      });
      showToast({ title: 'New Resource Added', description: name, variant: 'success' });
    }
    setModalOpen(false);
  };

  const visible = resources.filter((r) => (showArchived ? r.isArchived : !r.isArchived));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Manage Resources</h1>
          <p className="mt-1 text-sm text-slate-500">
            Add new spaces, update capacities, configure working hours, or toggle maintenance.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowArchived((s) => !s)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
          >
            {showArchived ? 'View Active' : 'View Archived'}
          </button>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Resource
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visible.map((r) => (
          <div
            key={r.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center gap-3">
                <img
                  src={r.images[0]}
                  alt={r.name}
                  className="h-16 w-20 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-slate-400">{r.code}</span>
                    {r.underMaintenance && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        Maintenance
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                    {r.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {r.building} • {r.roomNumber} • Cap {r.capacity}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                onClick={() => openEditModal(r)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit
              </button>
              <button
                onClick={() => {
                  toggleResourceMaintenance(r.id, !r.underMaintenance);
                  showToast({
                    title: !r.underMaintenance ? 'Marked Under Maintenance' : 'Availability Restored',
                    description: r.name,
                    variant: 'info',
                  });
                }}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                  r.underMaintenance
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700'
                }`}
              >
                <Wrench className="h-3.5 w-3.5" />
                {r.underMaintenance ? 'Restore' : 'Maintenance'}
              </button>
              {r.isArchived ? (
                <button
                  onClick={() => archiveResource(r.id, false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore
                </button>
              ) : (
                <button
                  onClick={() => setArchiveTarget(r)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  <Archive className="h-3.5 w-3.5" />
                  Archive
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs overflow-y-auto">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-4 my-8"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">
                {editing ? `Edit ${editing.name}` : 'Add New Campus Resource'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Resource Code *</label>
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Resource Name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ResourceCategory)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {RESOURCE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Department</label>
                <select
                  value={departmentName}
                  onChange={(e) => setDepartmentName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Building</label>
                <input
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Floor</label>
                <input
                  value={floor}
                  onChange={(e) => setFloor(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Room No.</label>
                <input
                  required
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Capacity</label>
                <input
                  type="number"
                  min={1}
                  value={capacity}
                  onChange={(e) => setCapacity(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Open Time</label>
                <input
                  type="time"
                  value={openTime}
                  onChange={(e) => setOpenTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Close Time</label>
                <input
                  type="time"
                  value={closeTime}
                  onChange={(e) => setCloseTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Coordinator Name</label>
                <input
                  value={coordinatorName}
                  onChange={(e) => setCoordinatorName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Coordinator Email</label>
                <input
                  type="email"
                  value={coordinatorEmail}
                  onChange={(e) => setCoordinatorEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Resource Image (Upload or URL)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                />
                <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700">
                  <Upload className="h-3.5 w-3.5" />
                  Upload File
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-2">Equipment</label>
              <div className="flex flex-wrap gap-1.5">
                {Object.values(EQUIPMENT_CATALOG).map((eq) => {
                  const active = selectedEq.includes(eq.slug);
                  return (
                    <button
                      key={eq.slug}
                      type="button"
                      onClick={() =>
                        setSelectedEq((prev) =>
                          prev.includes(eq.slug) ? prev.filter((x) => x !== eq.slug) : [...prev, eq.slug]
                        )
                      }
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 text-slate-600 dark:border-slate-700'
                      }`}
                    >
                      {eq.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {editing ? 'Save Changes' : 'Create Resource'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title="Archive Resource?"
        description={`Archiving "${archiveTarget?.name}" hides it from student/faculty booking catalogs while preserving historical records.`}
        confirmLabel="Archive Resource"
        destructive
        onConfirm={() => {
          if (archiveTarget) {
            archiveResource(archiveTarget.id, true);
            showToast({ title: 'Resource Archived', description: archiveTarget.name, variant: 'info' });
          }
          setArchiveTarget(null);
        }}
        onCancel={() => setArchiveTarget(null)}
      />
    </div>
  );
};
