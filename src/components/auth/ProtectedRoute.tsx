import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth, UserRole } from '../../context/AuthContext';
import { ShieldAlert } from 'lucide-react';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  requiredTenantId?: string;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ 
  allowedRoles,
  requiredTenantId 
}) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-2 border-gold-500/30 border-t-gold-400 rounded-full animate-spin" />
          <span className="text-xs text-salon-400 font-semibold tracking-wider uppercase">
            Verifying Security Claims...
          </span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Super admin has unrestricted access everywhere
  if (user.role === 'super_admin') {
    return <Outlet />;
  }

  // Check if role is permitted
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" state={{ attemptedPath: location.pathname }} replace />;
  }

  // If specific tenantId is required (e.g. salon owner visiting specific tenant admin)
  if (requiredTenantId && user.role === 'salon_owner' && user.tenantId !== requiredTenantId) {
    return <Navigate to="/unauthorized" state={{ attemptedTenantId: requiredTenantId }} replace />;
  }

  return <Outlet />;
};
