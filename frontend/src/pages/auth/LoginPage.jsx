import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Home,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Users,
  Briefcase,
  User,
  Sparkles,
  Layers,
  Shield,
  Crown,
  Check,
  Lock,
  ChevronRight,
  Activity,
  Zap,
  TrendingUp,
  CheckCircle2,
  X } from
'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { getDashboardPath } from '../../utils/roleUtils';
import { demoCredentials, organization } from '../../data/mockData';


import { useSSOStore } from '../../store/ssoStore';
import { usePlanStore } from '../../store/planStore';
import { useTrialStore } from '../../store/trialStore';
import { SSOModal } from './SSOModal';
import { toast } from 'sonner';

const roleMeta = {
  ADMIN: { icon: ShieldCheck, color: '#0d9488', bg: '#f0fdfa', badge: 'Super Admin', desc: 'Full system & project config' },
  PROJECT_MANAGER: { icon: Briefcase, color: '#0284c7', bg: '#f0f9ff', badge: 'PM Lead', desc: 'Sprints & multi-projects' },
  MEMBER: { icon: User, color: '#ea580c', bg: '#fff7ed', badge: 'Developer', desc: 'Sprint tasks & execution' }
};

const rotatingAudiences = [
{ text: 'Agile Squads', icon: Zap, color: 'text-teal-600 bg-teal-50 border-teal-200' },
{ text: 'Engineering Teams', icon: Activity, color: 'text-indigo-600 bg-indigo-50 border-indigo-200' },
{ text: 'Product Managers', icon: Briefcase, color: 'text-sky-600 bg-sky-50 border-sky-200' },
{ text: 'Enterprise Orgs', icon: Crown, color: 'text-amber-600 bg-amber-50 border-amber-200' }];


export const LoginPage = () => {
  const navigate = useNavigate();
  const { login, isLoading, error, clearError } = useAuthStore();
  const { isDomainEnforced } = useSSOStore();

  // Mode Selection: 'PRO' vs 'TRIAL'
  const [activePortal, setActivePortal] = useState('PRO');
  const [activeSsoProvider, setActiveSsoProvider] = useState(null);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [localError, setLocalError] = useState(null);

  // Trial direct sign in state
  const [trialName, setTrialName] = useState('');
  const [trialWorkEmail, setTrialWorkEmail] = useState('');
  const [savedTrialUsers, setSavedTrialUsers] = useState([]);

  useEffect(() => {
    try {
      const users = JSON.parse(localStorage.getItem('flowexec_trial_users') || '[]');
      if (Array.isArray(users)) {
        // Automatically filter out any account matching 'shukhi'
        const cleaned = users.filter(
          (u) =>
          !u.name?.toLowerCase().includes('shukhi') &&
          !u.email?.toLowerCase().includes('shukhi')
        );
        if (cleaned.length !== users.length) {
          localStorage.setItem('flowexec_trial_users', JSON.stringify(cleaned));
        }
        setSavedTrialUsers(cleaned);
      }
    } catch {}
  }, []);

  const handleRemoveSavedUser = (userId, e) => {
    e.stopPropagation();
    try {
      const updated = savedTrialUsers.filter((u) => u.id !== userId);
      localStorage.setItem('flowexec_trial_users', JSON.stringify(updated));
      setSavedTrialUsers(updated);
      toast.success('Account removed from saved list');
    } catch {}
  };

  // Interactive Card Spotlight State
  const cardRef = useRef(null);
  const [spotlight, setSpotlight] = useState({ x: 0, y: 0, opacity: 0 });

  // Dynamic Rotating Headline State
  const [audienceIdx, setAudienceIdx] = useState(0);

  // Interactive Canvas Ref
  const canvasRef = useRef(null);

  // 1. Dynamic Text Switcher Timer
  useEffect(() => {
    const timer = setInterval(() => {
      setAudienceIdx((prev) => (prev + 1) % rotatingAudiences.length);
    }, 2800);
    return () => clearInterval(timer);
  }, []);

  // 2. Interactive Constellation Canvas Particle Effect
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId;
    let width = canvas.width = window.innerWidth;
    let height = canvas.height = window.innerHeight;

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Particle nodes
    const particleCount = Math.min(Math.floor(width * height / 22000), 55);
    const particles = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.7,
      vy: (Math.random() - 0.5) * 0.7,
      radius: Math.random() * 2 + 1.2,
      baseAlpha: Math.random() * 0.4 + 0.25,
      hue: Math.random() > 0.4 ? 174 : 195 // Teal / Cyan hues
    }));

    // Mouse tracking for interactive constellation pull
    const mouse = { x: -1000, y: -1000, active: false };
    const onMouseMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };
    const onMouseLeave = () => {
      mouse.active = false;
      mouse.x = -1000;
      mouse.y = -1000;
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseleave', onMouseLeave);

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Update and draw particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        // Bounce on edges
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;

        // Draw particle node
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, 80%, 42%, ${p.baseAlpha})`;
        ctx.fill();

        // Connect nearby particles
        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dx = p.x - p2.x;
          const dy = p.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 130) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            const lineAlpha = (1 - dist / 130) * 0.25;
            ctx.strokeStyle = `hsla(174, 75%, 45%, ${lineAlpha})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }

        // Connect particle to mouse cursor if near
        if (mouse.active) {
          const mdx = p.x - mouse.x;
          const mdy = p.y - mouse.y;
          const mdist = Math.sqrt(mdx * mdx + mdy * mdy);
          if (mdist < 160) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(mouse.x, mouse.y);
            const mouseLineAlpha = (1 - mdist / 160) * 0.45;
            ctx.strokeStyle = `hsla(174, 85%, 40%, ${mouseLineAlpha})`;
            ctx.lineWidth = 1.3;
            ctx.stroke();

            // Gentle gravity pull toward cursor
            p.x -= mdx * 0.008;
            p.y -= mdy * 0.008;
          }
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseleave', onMouseLeave);
    };
  }, []);

  // 3. Card Spotlight Cursor Event
  const handleCardMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setSpotlight({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      opacity: 1
    });
  };

  const handleCardMouseLeave = () => {
    setSpotlight((prev) => ({ ...prev, opacity: 0 }));
  };

  const domainEnforced = email ? isDomainEnforced(email) : false;

  const handleProLogin = async (e) => {
    e.preventDefault();
    clearError();
    setLocalError(null);
    const result = await login({ email, password });
    if (result.success && result.role) {
      if (result.role !== 'ADMIN') {
        useAuthStore.getState().logout();
        setLocalError('Access Restricted: Username and password login is reserved for Administrators only. All other team members (Project Managers, Team Leaders, Developers) must sign in via Microsoft.');
        return;
      }
      usePlanStore.getState().setPlan('PRO');
      toast.success('Welcome back, Administrator!');
      navigate(getDashboardPath(result.role));
    } else if (!result.success && result.error) {
      setLocalError(result.error);
    }
  };

  const handleDemoLogin = async (demo) => {
    clearError();
    setLocalError(null);
    if (demo.role !== 'ADMIN' && demo.email !== 'trial@demo.com') {
      setLocalError('Access Restricted: Only Administrators can sign in with password. Team members must sign in via Microsoft Entra ID.');
      return;
    }
    setEmail(demo.email);
    setPassword(demo.password);
    const result = await login({ email: demo.email, password: demo.password });
    if (result.success && result.role) {
      if (demo.email === 'trial@demo.com') {
        usePlanStore.getState().setPlan('TRIAL');
        navigate('/dashboard');
      } else {
        usePlanStore.getState().setPlan('PRO');
        toast.success(`Signed in as ${demo.label} (Super Admin)`);
        navigate(getDashboardPath(result.role));
      }
    } else if (!result.success && result.error) {
      setLocalError(result.error);
    }
  };

  const handleStartInstantTrial = async (e) => {
    if (e) e.preventDefault();
    clearError();
    setLocalError(null);
    setEmail('trial@demo.com');
    setPassword('Trial@123');
    const result = await login({ email: 'trial@demo.com', password: 'Trial@123' });
    if (result.success) {
      usePlanStore.getState().setPlan('TRIAL');
      navigate('/dashboard');
    }
  };

  const handleResumeUser = (targetUser) => {
    clearError();
    setLocalError(null);

    // 1. Restore todos
    const savedTodos = localStorage.getItem(`flowexec_todos_${targetUser.id}`);
    if (savedTodos) {
      try {
        const parsed = JSON.parse(savedTodos);
        if (Array.isArray(parsed)) {
          useAppStore.setState((s) => ({
            todos: [...s.todos.filter((t) => t.userId !== targetUser.id), ...parsed]
          }));
        }
      } catch {}
    }

    // 2. Auth & Plan
    usePlanStore.getState().setPlan('TRIAL');
    useAuthStore.setState({
      currentUser: { ...targetUser, organization, authProvider: 'PASSWORD' },
      isAuthenticated: true,
      isLoading: false,
      error: null
    });

    // 3. Init trial store
    useTrialStore.getState().initForCurrentUser(
      targetUser.id,
      targetUser.name,
      targetUser.email,
      targetUser.avatarColor
    );

    toast.success(`👋 Welcome back ${targetUser.name}! Resumed your trial workspace.`, { duration: 5000 });
    navigate('/dashboard');
  };

  const handleCreateCustomTrial = async (e) => {
    e.preventDefault();
    clearError();
    setLocalError(null);

    const emailTrimmed = trialWorkEmail.trim().toLowerCase();
    const nameTrimmed = trialName.trim() || emailTrimmed.split('@')[0];

    if (!emailTrimmed) {
      setLocalError('Please enter a valid work email.');
      return;
    }

    // 1. Check if user already exists in memory or localStorage
    const appUsers = useAppStore.getState().users;
    let existingUser = appUsers.find((u) => u.email.toLowerCase().trim() === emailTrimmed);

    if (!existingUser) {
      try {
        const savedUsers = JSON.parse(localStorage.getItem('flowexec_trial_users') || '[]');
        existingUser = savedUsers.find((u) => u.email.toLowerCase().trim() === emailTrimmed);
        if (existingUser) {
          useAppStore.setState((s) => ({
            users: [...s.users.filter((u) => u.id !== existingUser.id), existingUser]
          }));
        }
      } catch {}
    }

    if (existingUser) {
      handleResumeUser(existingUser);
      return;
    }

    // 2. NEW ACCOUNT: Create brand new, fresh trial user & workspace
    const sanitizedId = 'u-trial-' + emailTrimmed.replace(/[^a-zA-Z0-9]/g, '-');
    const newUser = {
      id: sanitizedId,
      organizationId: 'org-001',
      employeeId: `TRL${Math.floor(1000 + Math.random() * 9000)}`,
      name: nameTrimmed,
      email: emailTrimmed,
      role: 'MEMBER',
      status: 'ACTIVE',
      avatarColor: '#0d9488',
      jobTitle: 'Trial Evaluator',
      authProvider: 'PASSWORD',
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString()
    };

    // Save user in localStorage
    try {
      const savedUsers = JSON.parse(localStorage.getItem('flowexec_trial_users') || '[]');
      const updatedUsers = [...savedUsers.filter((u) => u.id !== newUser.id), newUser];
      localStorage.setItem('flowexec_trial_users', JSON.stringify(updatedUsers));
      setSavedTrialUsers(updatedUsers);
    } catch {}

    // Create 3 fresh initial starter tasks specifically for this user
    const starterTasks = [
    {
      id: `todo-${sanitizedId}-1`,
      userId: sanitizedId,
      title: 'Review Sprint 1 Agile Backlog & Task Board',
      notes: 'Explore Kanban swimlanes, drag and drop cards to update status.',
      priority: 'HIGH',
      completed: false,
      source: 'PERSONAL',
      dueDate: new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: `todo-${sanitizedId}-2`,
      userId: sanitizedId,
      title: 'Test Custom Issue Transition Workflow',
      notes: 'Move work items across To Do, In Progress, Review and Done states.',
      priority: 'MEDIUM',
      completed: false,
      source: 'PERSONAL',
      dueDate: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    },
    {
      id: `todo-${sanitizedId}-3`,
      userId: sanitizedId,
      title: 'Explore Agile Velocity & Burndown Reports',
      notes: 'Check 7-day velocity trends and team burndown analytics.',
      priority: 'LOW',
      completed: false,
      source: 'PERSONAL',
      dueDate: new Date(Date.now() + 86400000 * 4).toISOString().split('T')[0],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }];


    // Save starter tasks to localStorage
    try {
      localStorage.setItem(`flowexec_todos_${sanitizedId}`, JSON.stringify(starterTasks));
    } catch {}

    // Add user and starter tasks to store
    useAppStore.setState((s) => ({
      users: [...s.users.filter((u) => u.id !== newUser.id), newUser],
      todos: [...s.todos.filter((t) => t.userId !== sanitizedId), ...starterTasks]
    }));

    // Authenticate as this new user
    usePlanStore.getState().setPlan('TRIAL');
    useAuthStore.setState({
      currentUser: { ...newUser, organization, authProvider: 'PASSWORD' },
      isAuthenticated: true,
      isLoading: false,
      error: null
    });
    useTrialStore.getState().initForCurrentUser(
      newUser.id,
      newUser.name,
      newUser.email,
      newUser.avatarColor
    );

    navigate('/dashboard');
  };

  const matchedTrialUser = savedTrialUsers.find(
    (u) => u.email.toLowerCase().trim() === trialWorkEmail.toLowerCase().trim()
  );

  const activeError = localError || error;
  const currentAudience = rotatingAudiences[audienceIdx];
  const AudienceIcon = currentAudience.icon;

  return (/*#__PURE__*/
    React.createElement("div", { className: "min-h-screen bg-slate-50 relative flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8 font-sans selection:bg-teal-500 selection:text-white overflow-hidden" }, /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => navigate('/home'),
      className: "fixed top-4 left-4 sm:top-6 sm:left-6 z-30 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/90 hover:bg-white text-slate-700 hover:text-teal-700 border border-slate-200/90 shadow-sm hover:shadow-md transition-all font-semibold text-xs backdrop-blur cursor-pointer group"
    }, /*#__PURE__*/
      React.createElement(ArrowLeft, { className: "w-4 h-4 text-slate-400 group-hover:text-teal-600 group-hover:-translate-x-0.5 transition-transform" }), /*#__PURE__*/
      React.createElement("span", null, "Back to Home")
    ), /*#__PURE__*/


    React.createElement("canvas", {
      ref: canvasRef,
      className: "absolute inset-0 pointer-events-none z-0",
      style: { width: '100%', height: '100%' } }
    ), /*#__PURE__*/


    React.createElement("div", { className: "absolute inset-0 bg-dot-pattern opacity-50 pointer-events-none z-0" }), /*#__PURE__*/


    React.createElement("div", { className: "absolute -top-28 -left-28 w-[32rem] h-[32rem] bg-teal-200/35 rounded-full blur-[100px] pointer-events-none animate-float z-0" }), /*#__PURE__*/
    React.createElement("div", { className: "absolute top-1/3 -right-28 w-[32rem] h-[32rem] bg-sky-200/35 rounded-full blur-[100px] pointer-events-none animate-float-slow z-0" }), /*#__PURE__*/
    React.createElement("div", { className: "absolute -bottom-28 left-1/4 w-[28rem] h-[28rem] bg-emerald-200/30 rounded-full blur-[90px] pointer-events-none animate-pulse-glow z-0" }), /*#__PURE__*/


    React.createElement("div", {
      ref: cardRef,
      onMouseMove: handleCardMouseMove,
      onMouseLeave: handleCardMouseLeave,
      className: "w-full max-w-4xl bg-white/95 backdrop-blur-2xl rounded-3xl border border-slate-200/90 shadow-[0_20px_60px_-15px_rgba(15,23,42,0.08)] overflow-hidden my-auto grid grid-cols-1 lg:grid-cols-12 animate-slide-up relative z-10 transition-shadow duration-300" }, /*#__PURE__*/


    React.createElement("div", {
      className: "pointer-events-none absolute inset-0 z-20 transition-opacity duration-300",
      style: {
        opacity: spotlight.opacity,
        background: `radial-gradient(480px circle at ${spotlight.x}px ${spotlight.y}px, rgba(13, 148, 136, 0.08), transparent 70%)`
      } }
    ), /*#__PURE__*/


    React.createElement("div", {
      className: `lg:col-span-5 p-7 sm:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-200/80 transition-colors duration-500 relative z-10 ${
      activePortal === 'PRO' ?
      'bg-gradient-to-b from-slate-50/95 via-teal-50/20 to-slate-50/80' :
      'bg-gradient-to-b from-teal-50/70 via-emerald-50/30 to-slate-50/80'}` }, /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/

    React.createElement("div", { className: "flex items-center justify-between mb-6" }, /*#__PURE__*/
    React.createElement("div", {
      className: "flex items-center gap-3 group cursor-pointer",
      onClick: () => navigate('/home'),
      title: "Back to Home"
    }, /*#__PURE__*/
    React.createElement("img", {
      src: "/limber-lithe-mark.png",
      alt: "Limber Lithe",
      className: "w-10 h-10 rounded-2xl object-contain shadow-md group-hover:scale-105 group-hover:rotate-3 transition-transform duration-300"
    }), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2" }, /*#__PURE__*/
    React.createElement("span", { className: "text-lg font-black text-slate-900 tracking-tight font-display group-hover:text-teal-700 transition-colors" }, "Limber Lithe"

    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 border border-teal-200" },
    activePortal === 'PRO' ? 'Enterprise' : 'Trial'
    )
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-[11px] text-slate-500 font-medium" }, "Agile Work Management")
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 shadow-2xs" }, /*#__PURE__*/
    React.createElement("span", { className: "relative flex h-2 w-2" }, /*#__PURE__*/
    React.createElement("span", { className: "animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" }), /*#__PURE__*/
    React.createElement("span", { className: "relative inline-flex rounded-full h-2 w-2 bg-emerald-500" })
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-emerald-800 uppercase tracking-wider" }, "Live")
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "mb-4" }, /*#__PURE__*/
    React.createElement("div", { className: "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wide border shadow-2xs transition-all duration-300 mb-2.5 bg-white border-slate-200 text-slate-700" }, /*#__PURE__*/
    React.createElement(AudienceIcon, { className: "w-3.5 h-3.5 text-teal-600 animate-pulse" }), /*#__PURE__*/
    React.createElement("span", null, "Built for"), /*#__PURE__*/
    React.createElement("span", { className: `px-2 py-0.2 rounded-md font-extrabold border ${currentAudience.color} transition-all duration-300` },
    currentAudience.text
    )
    ), /*#__PURE__*/

    React.createElement("h1", { className: "text-2xl font-black text-slate-900 tracking-tight font-display leading-snug" },
    activePortal === 'PRO' ?
    'Full organizational power & unlimited agile scale' :
    'Experience agile speed in a sample workspace'
    ), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-600 leading-relaxed font-medium mt-1.5" },
    activePortal === 'PRO' ?
    'Empower your teams with role-based access control, cross-project roadmaps, custom fields, and automated delivery pipelines.' :
    'Test drive pre-configured sprint backlogs, interactive Kanban boards, and burndown reports with zero setup.'
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "p-3.5 rounded-2xl bg-white/90 border border-slate-200/90 shadow-[0_4px_16px_rgba(0,0,0,0.04)] mb-4 space-y-2.5 relative overflow-hidden group" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between text-[11px] pt-0.5" }, /*#__PURE__*/
    React.createElement("span", { className: "font-bold text-slate-700 flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement(TrendingUp, { className: "w-3.5 h-3.5 text-teal-600" }), "Sprint 34 • Active Iteration"

    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-extrabold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200/60" }, "82% Completed"

    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "w-full h-2 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200/50" }, /*#__PURE__*/
    React.createElement("div", {
      className: "h-full bg-gradient-to-r from-teal-500 to-emerald-500 rounded-full relative",
      style: { width: '82%' } }
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "grid grid-cols-2 gap-2 pt-1 text-[11px]" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2 p-1.5 rounded-xl bg-slate-50 border border-slate-200/70 hover:border-teal-300 hover:bg-teal-50/30 transition-all cursor-default" }, /*#__PURE__*/
    React.createElement("div", { className: "w-5 h-5 rounded-md bg-teal-100 text-teal-700 flex items-center justify-center font-bold text-[10px]" }, /*#__PURE__*/
    React.createElement(Check, { className: "w-3 h-3 stroke-[3]" })
    ), /*#__PURE__*/
    React.createElement("span", { className: "font-semibold text-slate-700 truncate" }, "18 Done")
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2 p-1.5 rounded-xl bg-slate-50 border border-slate-200/70 hover:border-teal-300 hover:bg-teal-50/30 transition-all cursor-default" }, /*#__PURE__*/
    React.createElement("div", { className: "w-5 h-5 rounded-md bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-[10px]" }, /*#__PURE__*/
    React.createElement(Activity, { className: "w-3 h-3" })
    ), /*#__PURE__*/
    React.createElement("span", { className: "font-semibold text-slate-700 truncate" }, "4 In Review")
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "space-y-2" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-2.5 p-2 rounded-xl bg-white/80 border border-slate-200/70 hover:border-teal-300 hover:shadow-xs transition-all duration-200 group cursor-default" }, /*#__PURE__*/
    React.createElement("div", { className: "w-6 h-6 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 flex items-center justify-center shrink-0 group-hover:bg-teal-600 group-hover:text-white transition-colors" }, /*#__PURE__*/
    React.createElement(Check, { className: "w-3.5 h-3.5 stroke-[2.5]" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-slate-800 group-hover:text-teal-900 transition-colors" },
    activePortal === 'PRO' ? 'Unlimited Workspaces & Cross-Roadmaps' : 'Pre-loaded Sample E-Commerce Project'
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex items-center gap-2.5 p-2 rounded-xl bg-white/80 border border-slate-200/70 hover:border-teal-300 hover:shadow-xs transition-all duration-200 group cursor-default" }, /*#__PURE__*/
    React.createElement("div", { className: "w-6 h-6 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 flex items-center justify-center shrink-0 group-hover:bg-teal-600 group-hover:text-white transition-colors" }, /*#__PURE__*/
    React.createElement(Check, { className: "w-3.5 h-3.5 stroke-[2.5]" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-xs font-bold text-slate-800 group-hover:text-teal-900 transition-colors" },
    activePortal === 'PRO' ? 'Strict Granular RBAC (Admin, PM, TL, Member)' : 'Zero Credit Card • Instant 1-Click Free Trial'
    )
    )
    )
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between max-h-[92vh] overflow-y-auto no-scrollbar bg-white relative z-10" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/

    React.createElement("div", { className: "p-1.5 bg-slate-100/90 rounded-2xl border border-slate-200/80 grid grid-cols-2 gap-1.5 mb-6" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => {
        setActivePortal('PRO');
        clearError();
        setLocalError(null);
      },
      className: `py-2 px-3 rounded-xl text-xs font-bold transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer ${
      activePortal === 'PRO' ?
      'bg-white text-slate-900 shadow-sm border border-slate-200/90 scale-[1.01]' :
      'text-slate-500 hover:text-slate-800 hover:bg-slate-200/40'}` }, /*#__PURE__*/


    React.createElement(Crown, { className: `w-3.5 h-3.5 transition-transform duration-200 ${activePortal === 'PRO' ? 'text-amber-500 fill-amber-400 scale-110' : 'text-slate-400'}` }), /*#__PURE__*/
    React.createElement("span", null, "Pro Pack Login")
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => {
        setActivePortal('TRIAL');
        clearError();
        setLocalError(null);
      },
      className: `py-2 px-3 rounded-xl text-xs font-bold transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer ${
      activePortal === 'TRIAL' ?
      'bg-white text-teal-800 shadow-sm border border-teal-200 scale-[1.01]' :
      'text-slate-500 hover:text-slate-800 hover:bg-slate-200/40'}` }, /*#__PURE__*/


    React.createElement(Sparkles, { className: `w-3.5 h-3.5 transition-transform duration-200 ${activePortal === 'TRIAL' ? 'text-teal-600 scale-110' : 'text-slate-400'}` }), /*#__PURE__*/
    React.createElement("span", null, "Free Trial Access")
    )
    ),


    activePortal === 'PRO' && /*#__PURE__*/
    React.createElement("div", { className: "space-y-4 animate-fade-in duration-300" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between pb-1" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-xl font-black text-slate-900 font-display" }, "Enterprise Sign In"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mt-0.5" }, "Enter your organization credentials")
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-extrabold text-amber-800 bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 rounded-full shadow-2xs hover:scale-105 transition-transform" }, "Pro Pack Active"

    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "pt-1" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setActiveSsoProvider('microsoft'),
      className: "w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl border border-slate-200/90 hover:border-[#0078d4]/60 bg-white hover:bg-sky-50/40 hover:-translate-y-0.5 text-xs font-bold text-slate-800 transition-all duration-200 cursor-pointer shadow-xs group" }, /*#__PURE__*/

    React.createElement("div", { className: "grid grid-cols-2 gap-0.5 w-4 h-4 shrink-0 group-hover:scale-110 transition-transform" }, /*#__PURE__*/
    React.createElement("span", { className: "bg-[#f25022] rounded-[0.5px]" }), /*#__PURE__*/
    React.createElement("span", { className: "bg-[#7fba00] rounded-[0.5px]" }), /*#__PURE__*/
    React.createElement("span", { className: "bg-[#00a4ef] rounded-[0.5px]" }), /*#__PURE__*/
    React.createElement("span", { className: "bg-[#ffb900] rounded-[0.5px]" })
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-slate-800 text-xs font-bold" }, "Sign In with Microsoft Entra ID"), /*#__PURE__*/
    React.createElement("span", { className: "ml-auto text-[10px] font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200/60" }, "All Members")
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "relative flex items-center justify-center my-3.5" }, /*#__PURE__*/
    React.createElement("div", { className: "border-t border-slate-200 w-full" }), /*#__PURE__*/
    React.createElement("span", { className: "bg-white px-2.5 text-[10px] uppercase font-extrabold tracking-wider text-slate-500 whitespace-nowrap" }, "OR ADMINISTRATOR SIGN IN"

    ), /*#__PURE__*/
    React.createElement("div", { className: "border-t border-slate-200 w-full" })
    ), /*#__PURE__*/


    React.createElement("form", { onSubmit: handleProLogin, className: "space-y-3" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-1" }, /*#__PURE__*/
    React.createElement("label", { className: "text-xs font-bold text-slate-700 block" }, "Administrator Email / Username"

    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200" }, "Admin Only"

    )
    ), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      required: true,
      value: email,
      onChange: (e) => setEmail(e.target.value),
      className: "w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-teal-600 focus:bg-white focus:ring-4 focus:ring-teal-500/10 transition-all duration-200 font-medium placeholder:text-slate-400 shadow-2xs" }
    )
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between mb-1" }, /*#__PURE__*/
    React.createElement("label", { className: "text-xs font-bold text-slate-700" }, "Password"), /*#__PURE__*/
    React.createElement("button", { type: "button", className: "text-[11px] font-semibold text-teal-700 hover:underline" }, "Forgot?"

    )
    ), /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement("input", {
      type: showPassword ? 'text' : 'password',
      required: true,
      value: password,
      onChange: (e) => setPassword(e.target.value),
      className: "w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-teal-600 focus:bg-white focus:ring-4 focus:ring-teal-500/10 transition-all duration-200 pr-9 font-medium placeholder:text-slate-400 shadow-2xs" }
    ), /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      onClick: () => setShowPassword(!showPassword),
      className: "absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer transition-colors" },

    showPassword ? /*#__PURE__*/React.createElement(EyeOff, { className: "w-3.5 h-3.5" }) : /*#__PURE__*/React.createElement(Eye, { className: "w-3.5 h-3.5" })
    )
    )
    ),

    activeError && /*#__PURE__*/
    React.createElement("div", { className: "p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 animate-slide-in" },
    activeError
    ), /*#__PURE__*/



    React.createElement("button", {
      type: "submit",
      disabled: isLoading,
      className: "w-full py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-teal-700/20 hover:shadow-lg hover:shadow-teal-700/25 active:scale-[0.98] group" },


    isLoading ? /*#__PURE__*/
    React.createElement("div", { className: "w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" }) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement(ShieldCheck, { className: "w-3.5 h-3.5 text-teal-200 group-hover:scale-110 transition-transform duration-200" }), /*#__PURE__*/
    React.createElement("span", null, "Sign In as Administrator"), /*#__PURE__*/
    React.createElement(ArrowRight, { className: "w-3.5 h-3.5 group-hover:translate-x-1 transition-transform duration-200" })
    )

    )
    )
    ),



    activePortal === 'TRIAL' && /*#__PURE__*/
    React.createElement("div", { className: "space-y-4 animate-fade-in duration-300" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center justify-between pb-1" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h2", { className: "text-xl font-black text-slate-900 font-display" }, "Free Trial Access"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mt-0.5" }, "Test drive all core agile features for 7 days")
    ), /*#__PURE__*/
    React.createElement("span", { className: "text-[10px] font-extrabold text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full shadow-2xs hover:scale-105 transition-transform" }, "No Credit Card"

    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "p-4 rounded-2xl bg-gradient-to-br from-teal-50/80 via-emerald-50/40 to-white border border-teal-200 shadow-2xs space-y-3 hover:shadow-md transition-shadow duration-300" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3" }, /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-2xl bg-teal-600 text-white flex items-center justify-center font-black shadow-xs shrink-0 animate-pulse" }, /*#__PURE__*/
    React.createElement(Sparkles, { className: "w-5 h-5" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h3", { className: "text-sm font-black text-slate-900" }, "Explore Preloaded Demo Project"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 leading-tight mt-0.5 font-medium" }, "Instant trial workspace with 12 agile work items, active iteration & burndown reports."

    )
    )
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: () => handleStartInstantTrial(),
      className: "w-full py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-[0.98] group" }, /*#__PURE__*/

    React.createElement("span", null, "Start 7-Day Free Trial"), /*#__PURE__*/
    React.createElement(ArrowRight, { className: "w-3.5 h-3.5 group-hover:translate-x-1 transition-transform duration-200" })
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "relative flex items-center justify-center my-3" }, /*#__PURE__*/
    React.createElement("div", { className: "border-t border-slate-200 w-full" }), /*#__PURE__*/
    React.createElement("span", { className: "bg-white px-2 text-[10px] uppercase font-bold tracking-wider text-slate-400" }, "or customize your trial workspace"

    ), /*#__PURE__*/
    React.createElement("div", { className: "border-t border-slate-200 w-full" })
    ), /*#__PURE__*/


    React.createElement("form", { onSubmit: handleCreateCustomTrial, className: "space-y-3" }, /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "text-xs font-bold text-slate-700 block mb-1" }, "Your Name"

    ), /*#__PURE__*/
    React.createElement("input", {
      type: "text",
      placeholder: "e.g., Alex Morgan",
      value: trialName,
      onChange: (e) => setTrialName(e.target.value),
      className: "w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-teal-600 focus:bg-white focus:ring-4 focus:ring-teal-500/10 font-medium shadow-2xs placeholder:text-slate-400 transition-all duration-200" }
    )
    ), /*#__PURE__*/

    React.createElement("div", null, /*#__PURE__*/
    React.createElement("label", { className: "text-xs font-bold text-slate-700 block mb-1" }, "Work Email"

    ), /*#__PURE__*/
    React.createElement("input", {
      type: "email",
      required: true,
      placeholder: "alex@company.com",
      value: trialWorkEmail,
      onChange: (e) => setTrialWorkEmail(e.target.value),
      className: "w-full px-3.5 py-2.5 bg-slate-50/70 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-teal-600 focus:bg-white focus:ring-4 focus:ring-teal-500/10 font-medium shadow-2xs placeholder:text-slate-400 transition-all duration-200" }
    )
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "submit",
      className: "w-full py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-2xs active:scale-[0.98] group" },

    matchedTrialUser ? /*#__PURE__*/
    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement("span", null, "Resume ", matchedTrialUser.name, "'s Workspace"), /*#__PURE__*/
    React.createElement(ArrowRight, { className: "w-3.5 h-3.5 group-hover:translate-x-1 transition-transform duration-200" })
    ) : /*#__PURE__*/

    React.createElement(React.Fragment, null, /*#__PURE__*/
    React.createElement("span", null, "Create & Enter Trial Project"), /*#__PURE__*/
    React.createElement(ChevronRight, { className: "w-3.5 h-3.5 group-hover:translate-x-1 transition-transform duration-200" })
    )

    ), /*#__PURE__*/

    React.createElement("p", { className: "text-[11px] text-center text-slate-500 font-medium pt-0.5" }, "✨ New emails receive a brand new trial workspace. Returning emails restore previous progress."

    )
    )
    )

    )
    )
    ), /*#__PURE__*/


    React.createElement(SSOModal, {
      provider: activeSsoProvider,
      isOpen: !!activeSsoProvider,
      onClose: () => setActiveSsoProvider(null),
      defaultEmail: email }
    )
    ));

};