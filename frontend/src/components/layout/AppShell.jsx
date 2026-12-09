import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import {
  SIDEBAR_DEFAULT_WIDTH,
  SIDEBAR_EXPANDED_WIDTH,
  SIDEBAR_ICON_ONLY_BELOW,
  SIDEBAR_MIN_WIDTH,
  clampSidebarWidth,
  readSidebarWidth,
  storeSidebarWidth } from
'./sidebarWidth';

export const AppShell = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(readSidebarWidth);
  const [sidebarResizing, setSidebarResizing] = useState(false);
  const sidebarWidthRef = useRef(sidebarWidth);
  sidebarWidthRef.current = sidebarWidth;
  const lastExpandedWidthRef = useRef(
    sidebarWidth > SIDEBAR_ICON_ONLY_BELOW ? sidebarWidth : SIDEBAR_EXPANDED_WIDTH
  );
  const mainRef = useRef(null);
  const location = useLocation();

  const normalizedPath = location.pathname.replace(/\/+$/, '');
  // Topbar (global search, notifications, profile) renders ONLY on the
  // Home page (the role-based dashboard). Every other authenticated route
  // renders its own page header (breadcrumb, module tabs, actions) and
  // must not show the global header. The auth flow (login / sso) also
  // runs without it.
  const HOME_ROUTES = ['', '/', '/dashboard', '/admin', '/pm', '/tl', '/member'];
  const isHomeRoute = HOME_ROUTES.includes(normalizedPath);
  const showTopbar = false;

  const toggleCollapse = () => {
    setSidebarWidth((prev) => {
      let next;
      if (prev > SIDEBAR_ICON_ONLY_BELOW) {
        // Remember the user's expanded width so re-expanding restores it,
        // then collapse down to the icon-only rail.
        lastExpandedWidthRef.current = prev;
        next = SIDEBAR_MIN_WIDTH;
      } else {
        next = clampSidebarWidth(lastExpandedWidthRef.current || SIDEBAR_EXPANDED_WIDTH);
      }
      storeSidebarWidth(next);
      return next;
    });
  };

  // Continuous drag-resize of the sidebar width. Pointer listeners live on
  // window so releasing outside the handle still ends the drag cleanly.
  const handleSidebarResizeStart = useCallback((e) => {
    e.preventDefault();
    const handle = e.currentTarget;
    try {
      handle.setPointerCapture(e.pointerId);
    } catch {

      /* synthetic pointers (tests) cannot be captured — window listeners still work */}
    const startX = e.clientX;
    const startWidth = sidebarWidthRef.current;
    let latest = startWidth;
    setSidebarResizing(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev) => {
      latest = clampSidebarWidth(startWidth + (ev.clientX - startX));
      setSidebarWidth(latest);
    };
    const onEnd = () => {
      setSidebarResizing(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      if (latest > SIDEBAR_ICON_ONLY_BELOW) lastExpandedWidthRef.current = latest;
      storeSidebarWidth(latest);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  }, []);

  // Reset scroll on route change
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);

  return (/*#__PURE__*/
    React.createElement("div", { className: "flex h-screen overflow-hidden bg-white" }, /*#__PURE__*/

    React.createElement("div", { className: `hidden lg:flex flex-shrink-0 ${sidebarResizing ? 'transition-none' : 'transition-all duration-300'}` }, /*#__PURE__*/
    React.createElement(Sidebar, {
      width: sidebarWidth,
      resizing: sidebarResizing,
      onToggleCollapse: toggleCollapse,
      onResizeStart: handleSidebarResizeStart }
    )
    ),


    sidebarOpen && /*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-40 lg:hidden" }, /*#__PURE__*/
    React.createElement("div", {
      className: "absolute inset-0 bg-black/50 backdrop-blur-sm",
      onClick: () => setSidebarOpen(false) }
    ), /*#__PURE__*/
    React.createElement("div", { className: "absolute left-0 top-0 h-full z-50 shadow-modal" }, /*#__PURE__*/
    React.createElement(Sidebar, { width: sidebarWidth, onClose: () => setSidebarOpen(false) })
    )
    ), /*#__PURE__*/



    React.createElement("div", { className: "flex-1 min-w-0 flex flex-col bg-white" },
    showTopbar && /*#__PURE__*/
    React.createElement(Topbar, {
      onMenuToggle: () => setSidebarOpen(!sidebarOpen),
      sidebarOpen: sidebarOpen }
    ),

    !showTopbar && /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      className: "lg:hidden fixed top-3 left-3 z-30 p-2 rounded-xl bg-white/90 backdrop-blur-sm shadow-md border border-slate-200 text-slate-600 hover:text-slate-900 cursor-pointer",
      onClick: () => setSidebarOpen(true),
      "aria-label": "Open mobile menu" }, /*#__PURE__*/

    React.createElement(Menu, { className: "w-5 h-5" })
    ), /*#__PURE__*/

    React.createElement("main", {
      ref: mainRef,
      className: "flex-1 min-w-0 overflow-y-auto overflow-x-hidden scrollbar-thin relative scroll-smooth bg-white" }, /*#__PURE__*/

    React.createElement("div", { className: "w-full max-w-full px-3 sm:px-4 pt-2.5 sm:pt-3 pb-5 animate-fade-in" }, /*#__PURE__*/
    React.createElement(Outlet, null)
    )
    )
    )
    ));

};