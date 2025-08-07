import { Routes, Route, Navigate } from 'react-router-dom';
import { useAppSelector } from '../store';
import LoginPage from '../pages/login/LoginPage';
import DashboardPage from '../pages/dashboard/DashboardPage';
import StudentsPage from '../pages/students/StudentsPage';
import TeachersPage from '../pages/teachers/TeachersPage';
import SettingsPage from '../pages/settings/SettingsPage';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[];
}

const ProtectedRoute = ({ children, allowedRoles }: ProtectedRouteProps) => {
  const { user } = useAppSelector((state) => state.auth);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      
      <Route
        path="/students"
        element={
          <ProtectedRoute allowedRoles={['superadmin', 'orgadmin', 'schooladmin', 'teacher']}>
            <StudentsPage />
          </ProtectedRoute>
        }
      />
      
      <Route
        path="/teachers"
        element={
          <ProtectedRoute allowedRoles={['superadmin', 'orgadmin', 'schooladmin']}>
            <TeachersPage />
          </ProtectedRoute>
        }
      />
      
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        }
      />
      
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};

export default AppRoutes; 