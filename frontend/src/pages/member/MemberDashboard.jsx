import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { ModernWarmDashboard } from '../../components/dashboard/ModernWarmDashboard';

export const MemberDashboard = () => {
  const navigate = useNavigate();
  const { currentUser, token } = useAuthStore();
  const { fetchProjects, fetchUsers } = useAppStore();

  // Auto-redirect if user's role has been upgraded beyond Member
  useEffect(() => {
    if (currentUser?.role === 'PROJECT_MANAGER') {
      navigate('/pm', { replace: true });
    } else if (currentUser?.role === 'ADMIN') {
      navigate('/admin', { replace: true });
    }
  }, [currentUser?.role, navigate]);

  // Sync projects and users on mount
  useEffect(() => {
    if (fetchProjects) fetchProjects(token);
    if (fetchUsers) fetchUsers(token);
  }, [token, fetchProjects, fetchUsers]);

  return <ModernWarmDashboard />;
};

export default MemberDashboard;
