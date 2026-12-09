import React from 'react';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { TasksListPage } from '../shared/TasksListPage';

export const MyTasksPage = () => {
  const { currentUser } = useAuthStore();

  return (/*#__PURE__*/
    React.createElement("div", { className: "space-y-4 animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h1", { className: "page-title" }, "My Assigned Tasks"), /*#__PURE__*/
    React.createElement("p", { className: "page-subtitle" }, "View and update all tasks assigned directly to you")
    ), /*#__PURE__*/

    React.createElement(TasksListPage, null)
    ));

};