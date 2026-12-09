import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { ModernWarmDashboard } from '../../components/dashboard/ModernWarmDashboard';
import { CreateUserModal } from './CreateUserModal';
import { CreateProjectModal } from './CreateProjectModal';

export const AdminDashboard = () => {
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [showCreateProject, setShowCreateProject] = useState(false);

  return (/*#__PURE__*/
    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(ModernWarmDashboard, {
      onCreateProject: () => setShowCreateProject(true),
      onCreateUser: () => setShowCreateUser(true) }
    ),
    showCreateUser && /*#__PURE__*/React.createElement(CreateUserModal, { onClose: () => setShowCreateUser(false) }),
    showCreateProject && /*#__PURE__*/React.createElement(CreateProjectModal, { onClose: () => setShowCreateProject(false) })
    ));

};