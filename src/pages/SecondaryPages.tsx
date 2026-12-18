import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  Heart,
  MapPin,
  Moon,
  RotateCcw,
  Save,
  Sun,
  Users,
} from 'lucide-react';
import { useCampus } from '@/context/CampusContext';
import { useTheme } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { DEPARTMENTS } from '@/data/seedData';

export const FavouritesPage: React.FC = () => {
  const { resources, favourites, toggleFavourite } = useCampus();
  const navigate = useNavigate();

  const favResources = resources.filter((r) => !r.isArchived && favourites.includes(r.id));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Favourite Resources
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Quick access to your bookmarked laboratories, classrooms, and study pods.
        </p>
      </div>

      {favResources.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-base font-semibold">No favourites saved yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Click the heart icon on any resource card to pin it here.
          </p>
          <button
            onClick={() => navigate('/explore')}
            className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Explore Resources
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {favResources.map((r) => (
            <div
              key={r.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="relative h-40">
                <img src={r.images[0]} alt={r.name} className="h-full w-full object-cover" />
                <button
                  onClick={() => toggleFavourite(r.id)}
                  className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-xs"
                >
                  <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
                </button>
              </div>
              <div className="p-5">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{r.name}</h3>
                <p className="mt-1 text-xs text-slate-500 flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {r.building}
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" /> {r.capacity}
                  </span>
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => navigate(`/resources/${r.id}`)}
                    className="flex-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold dark:border-slate-700"
                  >
                    Details
                  </button>
                  <button
                    onClick={() => navigate(`/book?resourceId=${r.id}`)}
                    className="flex-1 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white"
                  >
                    Book Now
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const NotificationsPage: React.FC = () => {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useCampus();
  const unread = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Notifications</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {unread} unread alert{unread === 1 ? '' : 's'}
          </p>
        </div>
        {unread > 0 && (
          <button
            onClick={markAllNotificationsRead}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <CheckCheck className="h-4 w-4 text-indigo-600" />
            Mark all as read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <Bell className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-2 text-sm font-semibold">No notifications yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => markNotificationRead(n.id)}
              className={`cursor-pointer rounded-2xl border p-4 transition ${
                n.isRead
                  ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  : 'border-indigo-200 bg-indigo-50/50 dark:border-indigo-500/30 dark:bg-indigo-500/10'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    {!n.isRead && <span className="h-2 w-2 rounded-full bg-indigo-600" />}
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {n.title}
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                </div>
                <span className="text-[11px] text-slate-400 whitespace-nowrap">
                  {new Date(n.createdAt).toLocaleDateString('en-IN')}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ProfilePage: React.FC = () => {
  const { currentUser, updateOwnProfile } = useCampus();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [departmentName, setDepartmentName] = useState(
    currentUser?.departmentName || DEPARTMENTS[0]
  );
  const [semester, setSemester] = useState<number>(currentUser?.semester || 5);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateOwnProfile({
      fullName,
      phone,
      departmentName,
      semester: currentUser?.role === 'student' ? semester : null,
    });
    showToast({ title: 'Profile updated', variant: 'success' });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Profile</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your KSIT academic details and contact information.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">USN / Employee ID</label>
            <input
              type="text"
              disabled
              value={currentUser?.identifier || ''}
              className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800/50"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">College Email</label>
            <input
              type="email"
              disabled
              value={currentUser?.email || ''}
              className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800/50"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Phone Number</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98450 XXXXX"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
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
          {currentUser?.role === 'student' && (
            <div>
              <label className="block text-xs font-semibold mb-1">Semester</label>
              <select
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>
                    Semester {s}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Save className="h-4 w-4" />
          Save Changes
        </button>
      </form>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { isDemoMode, resetDemoData } = useCampus();
  const { showToast } = useToast();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Customize appearance, timezone preferences, and demo workspace state.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold">Appearance Theme</p>
            <p className="text-xs text-slate-500">Switch between Light and Dark mode</p>
          </div>
          <button
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-slate-700"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            {theme === 'light' ? 'Switch to Dark' : 'Switch to Light'}
          </button>
        </div>

        <div className="border-t border-slate-100 pt-4 flex items-center justify-between dark:border-slate-800">
          <div>
            <p className="text-sm font-semibold">Campus Timezone</p>
            <p className="text-xs text-slate-500">All slots use Indian Standard Time</p>
          </div>
          <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-mono font-semibold dark:bg-slate-800">
            Asia/Kolkata (IST)
          </span>
        </div>

        {isDemoMode && (
          <div className="border-t border-slate-100 pt-4 flex items-center justify-between dark:border-slate-800">
            <div>
              <p className="text-sm font-semibold">Reset Demonstration Data</p>
              <p className="text-xs text-slate-500">
                Restore initial 20 resources, sample bookings, and demo accounts
              </p>
            </div>
            <button
              onClick={() => {
                resetDemoData();
                showToast({
                  title: 'Demo database reset',
                  description: 'All sample records restored relative to today.',
                  variant: 'info',
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo Data
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
