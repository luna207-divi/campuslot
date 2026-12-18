import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CampusProvider, useCampus } from '@/context/CampusContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ExploreResourcesPage } from '@/pages/ExploreResourcesPage';
import { ResourceDetailsPage } from '@/pages/ResourceDetailsPage';
import { SmartFindPage } from '@/pages/SmartFindPage';
import { CalendarPage } from '@/pages/CalendarPage';
import { BookResourcePage } from '@/pages/BookResourcePage';
import { MyBookingsPage } from '@/pages/MyBookingsPage';
import { LiveBoardPage } from '@/pages/LiveBoardPage';
import { VerifyPassPage } from '@/pages/VerifyPassPage';
import {
  FavouritesPage,
  NotificationsPage,
  ProfilePage,
  SettingsPage,
} from '@/pages/SecondaryPages';
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage';
import { AdminRequestsPage } from '@/pages/admin/AdminRequestsPage';
import { AdminResourcesPage } from '@/pages/admin/AdminResourcesPage';
import { AdminMaintenancePage, AdminUsersPage } from '@/pages/admin/AdminManagementPages';

const ProtectedRoute: React.FC<{ children: React.ReactNode; requireAdmin?: boolean }> = ({
  children,
  requireAdmin = false,
}) => {
  const { currentUser } = useCampus();
  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (requireAdmin && currentUser.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
};

const RootRedirect: React.FC = () => {
  const { currentUser } = useCampus();
  if (!currentUser) return <Navigate to="/login" replace />;
  return <Navigate to={currentUser.role === 'admin' ? '/admin' : '/dashboard'} replace />;
};

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <CampusProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/verify/:token" element={<VerifyPassPage />} />

              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/explore" element={<ExploreResourcesPage />} />
                <Route path="/resources/:id" element={<ResourceDetailsPage />} />
                <Route path="/smart-find" element={<SmartFindPage />} />
                <Route path="/live-board" element={<LiveBoardPage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/book" element={<BookResourcePage />} />
                <Route path="/bookings" element={<MyBookingsPage />} />
                <Route path="/favourites" element={<FavouritesPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/settings" element={<SettingsPage />} />

                {/* Admin Routes */}
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminOverviewPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/requests"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminRequestsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/resources"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminResourcesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/maintenance"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminMaintenancePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/users"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminUsersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/analytics"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminOverviewPage analyticsFocused />
                    </ProtectedRoute>
                  }
                />
              </Route>

              <Route path="/" element={<RootRedirect />} />
              <Route path="*" element={<RootRedirect />} />
            </Routes>
          </BrowserRouter>
        </CampusProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
