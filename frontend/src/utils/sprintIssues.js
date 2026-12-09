
import { useAppStore } from '../store/appStore';
import { matchId } from './idUtils';
import { getIssueKeyPrefix } from './projectIdentity';
import { isCancelledWorkItem } from './roleUtils';
import { resolveIssuePi, formatIssuePiLabel } from './programIncrement';
import { synthesizeTransitionHistory } from './statusTransitions';
import { sprints as initialMockSprints } from '../data/mockData';

const seedSprintIdSet = new Set(initialMockSprints.map((s) => s.id));

// One row of an expandable iteration section, as rendered on the Iterations page.
// Shared so the Issue Search page shows exactly the same issue records and counts.




















// Epic badge palette generator
const EPIC_COLORS = [
'bg-[#433827] text-[#fcd34d] border-[#785d26]', // Amber/Brown
'bg-[#b45309] text-white border-[#92400e]', // Orange
'bg-[#86198f] text-white border-[#701a75]', // Purple
'bg-[#be123c] text-white border-[#9f1239]', // Rose
'bg-[#c2410c] text-white border-[#9a3412]', // Dark Orange
'bg-[#1d4ed8] text-white border-[#1e40af]', // Blue
'bg-[#0369a1] text-white border-[#075985]', // Cyan
'bg-[#047857] text-white border-[#065f46]' // Emerald
];

export const getEpicColor = (epicName) => {
  let hash = 0;
  for (let i = 0; i < epicName.length; i++) {
    hash = (hash << 5) - hash + epicName.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % EPIC_COLORS.length;
  return EPIC_COLORS[index];
};

/**
 * Compute live project card metrics (completion rate, done/total work items, active sprint)
 * directly from DB-backed tasks and sprints rather than static project.progress fields.
 */
export const computeProjectCardMetrics = (project, tasks = [], sprints = [], piId = null) => {
  const projectId = project?.id;
  const projectSprints = (sprints || []).filter(
    (s) => s.projectId === projectId && !s.isArchived && (!piId || s.piId === piId)
  );
  const scopedSprintIds = new Set(projectSprints.map((s) => s.id));

  const projectTasks = (tasks || []).filter((t) => {
    if (t.projectId !== projectId || isCancelledWorkItem(t)) return false;
    if (!piId) return true;
    if (t.sprintId) return scopedSprintIds.has(t.sprintId);
    if (t.piId) return t.piId === piId;
    return project?.piId === piId;
  });
  const totalTasks = projectTasks.length;
  const doneTasks = projectTasks.filter((t) => t.status === 'DONE').length;
  const completionRate = totalTasks > 0
    ? Math.round((doneTasks / totalTasks) * 100)
    : (project?.status === 'COMPLETED' ? 100 : 0);

  const activeSprint = projectSprints.find((s) => s.status === 'ACTIVE') || null;
  const activeSprintLabel = activeSprint
    ? (activeSprint.iterationNumber || activeSprint.name || 'Active')
    : 'None';

  return {
    totalTasks,
    doneTasks,
    completionRate,
    activeSprint,
    activeSprintLabel
  };
};

// Display order for a project's iterations: active first, then upcoming chronologically,
// then completed (most recent first) — the reference backlog order. Issue keys are
// namespaced by this index, so every consumer must sort identically.
export const sortProjectSprints = (sprints, projectId) => {
  const statusRank = (s) => s.status === 'ACTIVE' ? 0 : s.status === 'PLANNED' ? 1 : 2;
  return (sprints || []).
  filter((s) => s.projectId === projectId && !s.isArchived).
  sort((a, b) => {
    const rankDiff = statusRank(a) - statusRank(b);
    if (rankDiff !== 0) return rankDiff;
    const startA = new Date(a.startDate).getTime();
    const startB = new Date(b.startDate).getTime();
    return a.status === 'COMPLETED' ? startB - startA : startA - startB;
  });
};

// Members shown on an iteration row: the sprint roster when set, otherwise the
// project team — never fabricated names.
export const isSystemAdminUser = (u) => {
  if (!u) return false;
  return (
    String(u.role || '').toUpperCase() === 'ADMIN' ||
    (u.name || '').trim().toLowerCase() === 'administrator' ||
    (u.name || '').trim().toLowerCase() === 'admin' ||
    (u.email || '').toLowerCase().startsWith('admin@')
  );
};

export const buildProjectTeamMembers = (
project,
teams,
users) =>
{
  const nonAdminUsers = (users || []).filter((u) => !isSystemAdminUser(u));
  const teamIds = project?.teamIds || [];
  const relTeams = (teams || []).filter((t) => teamIds.includes(t.id));
  const teamMemberIds = relTeams.flatMap((t) => t.memberIds || []);
  const projectMembershipUserIds = Array.isArray(project?.memberships)
    ? project.memberships.map((m) => m.userId)
    : [];
  const allMemberIds = [...new Set([...teamMemberIds, ...projectMembershipUserIds])];
  const teamUsers = nonAdminUsers.filter((u) => allMemberIds.includes(u.id) || u.id === project?.projectManagerId);

  if (teamUsers.length > 0) {
    return teamUsers;
  }
  // Fallback users if no specific team is attached
  return nonAdminUsers.slice(0, 15);
};

// Per-iteration issue lists: the sprint's real work items first, topped up with
// domain seed items so every expandable iteration section renders with realistic
// volume (matches the single-sprint behaviour this replaces).
export const buildSprintIssuesMap = (params) =>







{
  const { tasks, users, project, projectId, projectKey, projectTeamMembers, projectSprints } = params;
  const projectTasks = tasks.filter((t) => t.projectId === projectId);

  // Domain detection for all 5 project types
  const cat = (project?.category || '').toLowerCase();
  const pname = (project?.name || '').toLowerCase();
  const pkey = (project?.key || projectKey || '').toUpperCase();

  const isNursery = cat.includes('agriculture') || pname.includes('nursery') || pkey === 'NMS';
  const isFitness = cat.includes('fitness') || cat.includes('wellness') || pname.includes('fitness') || pkey === 'FMS';
  const isEducation = cat.includes('education') || cat.includes('training') || pname.includes('learning') || pkey === 'LMS';
  const isHealthcare = cat.includes('health') || cat.includes('life sciences') || pname.includes('hospital') || pkey === 'HMS';
  const isEcommerce = !isNursery && !isFitness && !isEducation && !isHealthcare || cat.includes('retail') || pname.includes('commerce') || pkey.includes('ECOMM');

  const domainEpics = isNursery ?
  ['Inventory & Plant Care', 'Greenhouse IoT & Climate', 'Botanical Care & Seedlings', 'Retail POS & Orders', 'Supply Chain & Nursery Logistics'] :
  isFitness ?
  ['Member Access & RFID Check-in', 'Trainer Scheduling & Classes', 'Membership Billing & Subscriptions', 'Facility & Equipment Telemetry', 'Member Mobile Experience'] :
  isEducation ?
  ['Course Catalog & Curriculum', 'Student Enrollment & Batches', 'Video Content & Streaming', 'Quiz & Assessment Engine', 'Discussion Forum & Community'] :
  isHealthcare ?
  ['Patient Records', 'Doctor Scheduling', 'Billing & Claims', 'Pharmacy & Lab', 'EMR Integration'] :
  ['Checkout & Cart', 'Product Catalog', 'Payment Gateway', 'Order Processing', 'Search & Discovery'];

  const nurserySeedData = [
  { title: 'Botanical Care Guidelines & Growth Rate Indexer', epic: 'Botanical Care & Seedlings', type: 'STORY', points: 5, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Priya Sharma' },
  { title: 'Soil Moisture & Ambient Temperature Sensor Telemetry', epic: 'Greenhouse IoT & Climate', type: 'TASK', points: 3, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Alex Chen' },
  { title: 'Seedling Batch Tracking & Germination Rate Calculator', epic: 'Botanical Care & Seedlings', type: 'TASK', points: 3, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Marcus Vance' },
  { title: 'Greenhouse Automatic Misting & Ventilation Control Engine', epic: 'Greenhouse IoT & Climate', type: 'STORY', points: 5, defaultStatus: 'DONE', priority: 'MEDIUM', assignee: 'Elena Rostova' },
  { title: 'Nursery Point of Sale (POS) Barcode & Pot Tag Printing', epic: 'Retail POS & Orders', type: 'TASK', points: 2, defaultStatus: 'IN_PROGRESS', priority: 'HIGH', assignee: 'Priya Sharma' },
  { title: 'Plant Disease & Pest Diagnostic Knowledge Base', epic: 'Botanical Care & Seedlings', type: 'BUG_FIX', points: 2, defaultStatus: 'IN_PROGRESS', priority: 'MEDIUM', assignee: 'David Kim' },
  { title: 'Hydroponic Nutrient Solution Dosing & pH Balancer', epic: 'Greenhouse IoT & Climate', type: 'TASK', points: 3, defaultStatus: 'IN_PROGRESS', priority: 'HIGH', assignee: 'Maya Patel' },
  { title: 'Wholesale Landscape Delivery Routing & Manifest Generator', epic: 'Supply Chain & Nursery Logistics', type: 'STORY', points: 5, defaultStatus: 'DONE', priority: 'MEDIUM', assignee: 'Liam O\'Connor' },
  { title: 'Rare Specimen Orchid Inventory & Quarantine Audit', epic: 'Inventory & Plant Care', type: 'TASK', points: 2, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Alex Chen' },
  { title: 'Customer Plant Care Reminder SMS & WhatsApp Integration', epic: 'Retail POS & Orders', type: 'STORY', points: 3, defaultStatus: 'DONE', priority: 'LOW', assignee: 'David Kim' },
  { title: 'Fertilizer & Organic Compost Stock Depletion Alert', epic: 'Inventory & Plant Care', type: 'TASK', points: 1, defaultStatus: 'TODO', priority: 'LOW', assignee: 'Marcus Vance' },
  { title: 'Seasonal Perennial Pricing Matrix & Catalog Export', epic: 'Inventory & Plant Care', type: 'TASK', points: 2, defaultStatus: 'TODO', priority: 'MEDIUM', assignee: 'Elena Rostova' }];


  const fitnessSeedData = [
  { title: 'Turnstile Optical Scanner & RFID Card Reader Firmware Link', epic: 'Member Access & RFID Check-in', type: 'TASK', points: 3, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Alex Chen' },
  { title: 'Member Check-in Access Control & Overdue Payment Gate Lock', epic: 'Member Access & RFID Check-in', type: 'BUG_FIX', points: 3, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Priya Sharma' },
  { title: 'Recurring Membership Billing & Stripe Card-on-File Tokenizer', epic: 'Membership Billing & Subscriptions', type: 'STORY', points: 5, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Marcus Vance' },
  { title: 'Trainer Personal Training (PT) Calendar & Slot Booking Sync', epic: 'Trainer Scheduling & Classes', type: 'STORY', points: 3, defaultStatus: 'DONE', priority: 'MEDIUM', assignee: 'Elena Rostova' },
  { title: 'Group Fitness Studio Class Capacity & Waitlist Engine', epic: 'Trainer Scheduling & Classes', type: 'TASK', points: 2, defaultStatus: 'IN_PROGRESS', priority: 'HIGH', assignee: 'Priya Sharma' },
  { title: 'Gym Floor Cardio Equipment Usage & Maintenance Hours Logger', epic: 'Facility & Equipment Telemetry', type: 'TASK', points: 2, defaultStatus: 'IN_PROGRESS', priority: 'MEDIUM', assignee: 'David Kim' },
  { title: 'Member Workout Log & Rep Tracker Mobile API Endpoint', epic: 'Member Mobile Experience', type: 'STORY', points: 5, defaultStatus: 'IN_PROGRESS', priority: 'HIGH', assignee: 'Maya Patel' },
  { title: 'Guest Pass Issuance & QR Code Visitor Registration', epic: 'Member Access & RFID Check-in', type: 'TASK', points: 1, defaultStatus: 'DONE', priority: 'MEDIUM', assignee: 'Liam O\'Connor' },
  { title: 'Locker Room Smart Lock Bluetooth Access & PIN Recovery', epic: 'Facility & Equipment Telemetry', type: 'TASK', points: 2, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Alex Chen' },
  { title: 'Diet & Nutritional Assessment Questionnaire Form Builder', epic: 'Member Mobile Experience', type: 'STORY', points: 3, defaultStatus: 'DONE', priority: 'LOW', assignee: 'David Kim' },
  { title: 'Body Composition Analyzer (InBody) Bluetooth Data Sync', epic: 'Facility & Equipment Telemetry', type: 'TASK', points: 3, defaultStatus: 'TODO', priority: 'LOW', assignee: 'Marcus Vance' },
  { title: 'Emergency Defibrillator & Facility Safety Inspection Checklist', epic: 'Facility & Equipment Telemetry', type: 'TASK', points: 1, defaultStatus: 'TODO', priority: 'MEDIUM', assignee: 'Elena Rostova' }];


  const educationSeedData = [
  { title: 'Video Lesson Adaptive Bitrate HLS Transcoding Pipeline', epic: 'Video Content & Streaming', type: 'TASK', points: 3, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Priya Sharma' },
  { title: 'Interactive Quiz & Timed Assessment Auto-Grading Engine', epic: 'Quiz & Assessment Engine', type: 'STORY', points: 5, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Alex Chen' },
  { title: 'Student Course Progress & Milestone Completion Certificate', epic: 'Course Catalog & Curriculum', type: 'TASK', points: 2, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Marcus Vance' },
  { title: 'Discussion Board Thread Nesting & Markdown Code Highlighting', epic: 'Discussion Forum & Community', type: 'STORY', points: 3, defaultStatus: 'DONE', priority: 'MEDIUM', assignee: 'Elena Rostova' },
  { title: 'Live Webinar Zoom & Google Meet Webhook Session Linker', epic: 'Video Content & Streaming', type: 'TASK', points: 2, defaultStatus: 'IN_PROGRESS', priority: 'HIGH', assignee: 'Priya Sharma' },
  { title: 'Assignment File Submission Anti-Plagiarism Similarity Checker', epic: 'Quiz & Assessment Engine', type: 'BUG_FIX', points: 3, defaultStatus: 'IN_PROGRESS', priority: 'MEDIUM', assignee: 'David Kim' },
  { title: 'Instructor Gradebook Export & CSV Report Generator', epic: 'Quiz & Assessment Engine', type: 'TASK', points: 2, defaultStatus: 'IN_PROGRESS', priority: 'HIGH', assignee: 'Maya Patel' },
  { title: 'Student Batch Cohort Assignment & Capacity Limit Guard', epic: 'Student Enrollment & Batches', type: 'TASK', points: 1, defaultStatus: 'DONE', priority: 'MEDIUM', assignee: 'Liam O\'Connor' },
  { title: 'SCORM 1.2 / 2004 Course Package Player Compatibility Layer', epic: 'Course Catalog & Curriculum', type: 'TASK', points: 5, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Alex Chen' },
  { title: 'Push Notification Service for Upcoming Assignment Deadlines', epic: 'Student Enrollment & Batches', type: 'STORY', points: 2, defaultStatus: 'DONE', priority: 'LOW', assignee: 'David Kim' },
  { title: 'Peer Review Rubric & Anonymous Submission Grading Flow', epic: 'Discussion Forum & Community', type: 'STORY', points: 3, defaultStatus: 'TODO', priority: 'LOW', assignee: 'Marcus Vance' },
  { title: 'Course Review & Star Rating Verification for Enrolled Students', epic: 'Course Catalog & Curriculum', type: 'TASK', points: 1, defaultStatus: 'TODO', priority: 'MEDIUM', assignee: 'Elena Rostova' }];


  const healthcareSeedData = [
  { title: 'Patient Registration & Insurance Eligibility API Verification', epic: 'Patient Records', type: 'TASK', points: 3, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Priya Sharma' },
  { title: 'Doctor Appointment Scheduling & Calendar Double-Booking Guard', epic: 'Doctor Scheduling', type: 'BUG_FIX', points: 3, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Alex Chen' },
  { title: 'Electronic Health Record (EHR) Clinical Encounter Notes Editor', epic: 'Patient Records', type: 'STORY', points: 5, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Marcus Vance' },
  { title: 'Inpatient Ward Bed Allocation & Census Real-time Tracker', epic: 'Doctor Scheduling', type: 'STORY', points: 1, defaultStatus: 'DONE', priority: 'MEDIUM', assignee: 'Elena Rostova' },
  { title: 'Pharmacy Medication Dispense & Drug Allergy Cross-Checking', epic: 'Pharmacy & Lab', type: 'STORY', points: 3, defaultStatus: 'IN_PROGRESS', priority: 'HIGH', assignee: 'Priya Sharma' },
  { title: 'Laboratory Test Orders & HL7 Pathology Results Ingestion', epic: 'Pharmacy & Lab', type: 'TASK', points: 2, defaultStatus: 'IN_PROGRESS', priority: 'MEDIUM', assignee: 'David Kim' },
  { title: 'Medical Insurance Claim Scrubber & Denial Management Flow', epic: 'Billing & Claims', type: 'STORY', points: 3, defaultStatus: 'IN_PROGRESS', priority: 'HIGH', assignee: 'Maya Patel' },
  { title: 'ICD-10 Diagnostic Coding Auto-Suggester & Compliance Validator', epic: 'Billing & Claims', type: 'STORY', points: 5, defaultStatus: 'DONE', priority: 'MEDIUM', assignee: 'Liam O\'Connor' },
  { title: 'Emergency Room Triage Assessment & Vital Signs Telemetry', epic: 'EMR Integration', type: 'TASK', points: 3, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Alex Chen' },
  { title: 'Audit Trail Export for HIPAA Compliance Inspection', epic: 'Patient Records', type: 'TASK', points: 1, defaultStatus: 'DONE', priority: 'LOW', assignee: 'David Kim' },
  { title: 'Patient Portal Mobile Tele-Consultation Video Session WebRTC', epic: 'EMR Integration', type: 'STORY', points: 1, defaultStatus: 'TODO', priority: 'LOW', assignee: 'Marcus Vance' },
  { title: 'Prescription PDF Barcode Generation for In-House Dispensary', epic: 'Pharmacy & Lab', type: 'TASK', points: 2, defaultStatus: 'TODO', priority: 'MEDIUM', assignee: 'Elena Rostova' }];


  const ecommerceSeedData = [
  { title: 'Product Search Algolia Indexing & Autocomplete Suggestions', epic: 'Search & Discovery', type: 'TASK', points: 3, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Priya Sharma' },
  { title: 'Shopping Cart Redis Caching & Guest Session Merge on Login', epic: 'Checkout & Cart', type: 'TASK', points: 3, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Priya Sharma' },
  { title: 'Checkout Multi-Step Shipping Address & Tax Rates Engine', epic: 'Checkout & Cart', type: 'STORY', points: 5, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Marcus Vance' },
  { title: 'Stripe & PayPal Webhook Idempotency & Signature Verification', epic: 'Payment Gateway', type: 'BUG_FIX', points: 1, defaultStatus: 'DONE', priority: 'MEDIUM', assignee: 'Elena Rostova' },
  { title: 'Inventory Real-Time Reservation & Stock Lock During Checkout', epic: 'Order Processing', type: 'STORY', points: 3, defaultStatus: 'IN_PROGRESS', priority: 'HIGH', assignee: 'Priya Sharma' },
  { title: 'Promotional Coupon Engine & Stackable Discount Validation', epic: 'Checkout & Cart', type: 'STORY', points: 2, defaultStatus: 'IN_PROGRESS', priority: 'MEDIUM', assignee: 'Alex Chen' },
  { title: 'Order Confirmation Email Dispatch with Dynamic Invoice PDF', epic: 'Order Processing', type: 'STORY', points: 3, defaultStatus: 'IN_PROGRESS', priority: 'HIGH', assignee: 'Maya Patel' },
  { title: 'Customer Address Autocomplete with Google Places Geocoding', epic: 'Checkout & Cart', type: 'TASK', points: 5, defaultStatus: 'DONE', priority: 'MEDIUM', assignee: 'Liam O\'Connor' },
  { title: 'GraphQL Federation Service for Catalog & Price Matrix', epic: 'Product Catalog', type: 'TASK', points: 3, defaultStatus: 'DONE', priority: 'HIGH', assignee: 'Alex Chen' },
  { title: 'Product Image WebP CDN Optimization & Thumbnail Pipeline', epic: 'Product Catalog', type: 'TASK', points: 1, defaultStatus: 'DONE', priority: 'LOW', assignee: 'David Kim' },
  { title: 'Returns & Refund Automation Flow with Carrier Label Generation', epic: 'Order Processing', type: 'STORY', points: 1, defaultStatus: 'TODO', priority: 'LOW', assignee: 'Marcus Vance' },
  { title: 'Single Sign-On (SSO) Session Revocation on Security Password Reset', epic: 'Search & Discovery', type: 'BUG_FIX', points: 2, defaultStatus: 'TODO', priority: 'MEDIUM', assignee: 'Elena Rostova' }];


  const domainSeedData = [];

  const map = {};
  const { issueStatusOverrides, issueResolutions, issueAssigneeOverrides } = useAppStore.getState();

  const materializedSeedKeys = new Set(
    projectTasks.
    map((t) => (t.issueKey || '').trim().toUpperCase()).
    filter(Boolean)
  );

  const allStorePis = params.pis || useAppStore.getState().pis || [];

  projectSprints.forEach((sprint, sprintIndex) => {
    const parentPi = resolveIssuePi({ piId: sprint.piId, sprintId: sprint.id, iterationNumber: sprint.iterationNumber, projectId: projectId || sprint.projectId }, projectSprints, allStorePis);
    const piReleaseTag = formatIssuePiLabel({ piId: sprint.piId, sprintId: sprint.id, iterationNumber: sprint.iterationNumber, projectId: projectId || sprint.projectId }, projectSprints, allStorePis, 'Unassigned');
    // Stable chronological sort so task keys and positions never shift
    const sprintTasks = projectTasks
      .filter((t) => t.sprintId === sprint.id)
      .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
    const keyBase = sprintIndex * 1000;
    const result = [];
    const claimedTitles = new Set();
    const claimedKeys = new Set();

    // Map existing sprint tasks first
    sprintTasks.forEach((t, index) => {
      const assignee = users.find((u) => u.id === (issueAssigneeOverrides[t.id] ?? t.assigneeId));
      const epic = t.component || domainEpics[index % domainEpics.length];
      const stableKey = t.key || t.issueKey || `${projectKey}-${keyBase + 101 + index}`;

      // Deduplicate: never allow duplicate entries for the same task
      if (claimedKeys.has(stableKey) || claimedTitles.has(t.id)) return;
      claimedKeys.add(stableKey);
      claimedTitles.add(t.id);

      const taskPi = resolveIssuePi({ piId: t.piId || t.pi, sprintId: sprint.id, projectId: t.projectId || project?.id }, projectSprints, allStorePis) || parentPi;
      const taskPiTag = formatIssuePiLabel({ piId: t.piId || t.pi, sprintId: sprint.id, projectId: t.projectId || project?.id }, projectSprints, allStorePis, piReleaseTag);

      result.push({
        id: t.id,
        key: stableKey,
        title: t.title,
        type: t.type === 'BUG_FIX' ? 'BUG' : t.type,
        priority: t.priority,
        status: t.status,
        resolution: t.status === 'DONE' ? t.resolution : undefined,
        releaseTag: taskPiTag,
        piNumber: taskPi?.number ?? (sprint.iterationNumber ? Number(sprint.iterationNumber.split('.')[0]) : null),
        piTitle: taskPi?.title || '',
        piId: taskPi?.id || t.piId || sprint.piId || null,
        epicName: epic,
        epicColor: getEpicColor(epic),
        assigneeName: assignee ? assignee.name : 'Unassigned',
        assigneeInitial: assignee ? assignee.name[0] : 'U',
        assigneeAvatarColor: assignee?.avatarColor || '#3b82f6',
        avatarUrl: assignee?.avatarUrl,
        storyPoints: t.storyPoints ?? undefined,
        updatedDate: t.completedAt ? t.completedAt.split('T')[0] : (t.updatedAt ? t.updatedAt.split('T')[0] : '')
      });
    });

    // Supplement with domain seed items to reach rich production iteration volume for demo seed sprints.
    if (seedSprintIdSet.has(sprint.id)) {
      domainSeedData.forEach((seed, idx) => {
        if (result.length >= 12) return;
        const seedId = `gen-${projectKey}-${sprintIndex}-${idx}`;
        const keyNum = keyBase + 500 + idx;
        const seedKey = `${projectKey}-${keyNum}`;

        if (materializedSeedKeys.has(seedKey.toUpperCase())) return;
        if (claimedTitles.has(seed.title.trim().toLowerCase())) return;

        const overridden = Object.prototype.hasOwnProperty.call(issueAssigneeOverrides, seedId);
        const assigneeUser = overridden ?
        users.find((u) => u.id === issueAssigneeOverrides[seedId]) :
        projectTeamMembers[idx % Math.max(1, projectTeamMembers.length)];

        // Status reflects the iteration status:
        // COMPLETED -> all items are DONE
        // ACTIVE -> realistic mix: earlier items DONE, middle IN_PROGRESS, later TODO
        // PLANNED -> upcoming work items: first 1-2 IN_PROGRESS/READY, rest TODO
        let targetStatus = seed.defaultStatus;
        if (sprint.status === 'COMPLETED') {
          targetStatus = 'DONE';
        } else if (sprint.status === 'PLANNED') {
          targetStatus = idx === 0 ? 'IN_PROGRESS' : 'TODO';
        } else if (sprint.status === 'ACTIVE') {
          targetStatus = idx < 6 ? 'DONE' : idx < 9 ? 'IN_PROGRESS' : 'TODO';
        }

        const finalStatus = issueStatusOverrides[seedId] ?? targetStatus;

        result.push({
          id: seedId,
          key: `${projectKey}-${keyNum}`,
          title: seed.title,
          type: seed.type,
          priority: seed.priority,
          status: finalStatus,
          resolution: finalStatus === 'DONE' ? issueResolutions[seedId] || 'DONE' : undefined,
          releaseTag: piReleaseTag,
          piNumber: parentPi?.number ?? (sprint.iterationNumber ? Number(sprint.iterationNumber.split('.')[0]) : 1),
          piTitle: parentPi?.title || '',
          piId: parentPi?.id || sprint.piId || null,
          epicName: seed.epic,
          epicColor: getEpicColor(seed.epic),
          assigneeName: overridden ? assigneeUser?.name || 'Unassigned' : assigneeUser ? assigneeUser.name : seed.assignee,
          assigneeInitial: overridden ? assigneeUser?.name[0] || 'U' : assigneeUser ? assigneeUser.name[0] : seed.assignee[0],
          assigneeAvatarColor: assigneeUser?.avatarColor || '#0284c7',
          avatarUrl: assigneeUser?.avatarUrl,
          storyPoints: seed.points,
          updatedDate: '2026-09-08'
        });
      });
    }

    map[sprint.id] = result;
  });

  return map;
};

/**
 * Resolve the task-detail target for an iteration issue row.
 * Existing store tasks are returned directly; seed issues are materialised into real
 * work items (creating the Epic -> Story parents on demand) exactly like the
 * Iterations page does, so both entry points share one task-detail behaviour.
 */
export const resolveIssueTaskId = (params) =>






{
  const { issue, projectId, sprintId, users, currentUser } = params;
  const store = useAppStore.getState();

  // Exact-issue lookup, in order of certainty:
  //  1. the row IS a store task (its id was used as the row id),
  //  2. a task already carries this issue's public key (opened before),
  //  3. same title in the same sprint (or a task not yet placed in a sprint).
  // Title matching across sprints is deliberately NOT enough: two iterations
  // can hold same-titled seed issues and each must open its own record.
  const existing =
  store.tasks.find((t) => matchId(t.id, issue.id)) ||
  store.tasks.find((t) => (t.issueKey || '').toUpperCase() === issue.key.toUpperCase()) ||
  store.tasks.find(
    (t) =>
    t.projectId === projectId &&
    t.title.toLowerCase() === issue.title.toLowerCase() && (
    !sprintId || !t.sprintId || t.sprintId === sprintId)
  );
  if (existing) return existing.id;

  // Work Queue rows (sprintId === null) must stay UNASSIGNED when materialised —
  // falling back to an iteration here would silently move the item out of the
  // queue just by opening it. Undefined keeps the legacy fallback (first
  // project sprint) for callers that never had a sprint context.
  const targetSprint =
  (sprintId ? store.sprints.find((s) => s.id === sprintId) : undefined) || (
  sprintId === null ? undefined : store.sprints.find((s) => s.projectId === projectId));

  // Find an existing Epic task matching this issue's epic name, or create one, so the
  // child task's parent hierarchy is resolved from real data.
  const resolveEpicParentId = (epicName) => {
    if (!epicName) return undefined;
    // Read the freshest store snapshot so records created earlier in this same handler
    // (epic, then story) are visible to the lookups that follow.
    const currentTasks = useAppStore.getState().tasks;
    const existingEpic = currentTasks.find(
      (t) => t.projectId === projectId && t.type === 'EPIC' && t.title.toLowerCase() === epicName.toLowerCase()
    );
    if (existingEpic) return existingEpic.id;
    const createdEpic = store.createTask({
      projectId,
      title: epicName,
      description: `Epic grouping delivery work for ${epicName}.`,
      type: 'EPIC',
      status: 'IN_PROGRESS',
      priority: 'MEDIUM',
      createdById: currentUser?.id || 'u-pm-01'
    });
    return createdEpic.id;
  };

  // The real hierarchy is Epic -> Story -> Task, so a task must never be stored
  // directly on the epic: it attaches to the story under that epic.
  const resolveStoryParentId = (epicName) => {
    const epicId = resolveEpicParentId(epicName);
    if (!epicId) return undefined;
    const currentTasks = useAppStore.getState().tasks;
    const existingStory = currentTasks.find(
      (t) => t.projectId === projectId && t.type === 'STORY' && t.parentId === epicId
    );
    if (existingStory) return existingStory.id;
    const createdStory = store.createTask({
      projectId,
      parentId: epicId,
      title: `${epicName} Delivery`,
      description: `Story grouping implementation tasks for ${epicName}.`,
      type: 'STORY',
      status: 'IN_PROGRESS',
      priority: 'MEDIUM',
      createdById: currentUser?.id || 'u-pm-01'
    });
    return createdStory.id;
  };

  // Honour an assignee override from the transition dialog first (including an
  // explicit "Unassigned"), else the row's assignee, else the first member.
  const overrideAssigneeId = store.issueAssigneeOverrides[issue.id];
  const assignedUser =
  overrideAssigneeId !== undefined ?
  users.find((u) => u.id === overrideAssigneeId) :
  users.find((u) => u.name === issue.assigneeName) || users[0];
  const assigneeId =
  overrideAssigneeId === '' ? undefined : assignedUser?.id;
  const parentId = issue.type === 'EPIC' ? undefined : resolveStoryParentId(issue.epicName);
  // Carry the issue's live workflow state onto the materialised record: status
  // overrides (incl. CANCELLED), its comments and its recorded transitions must
  // not be lost the moment a seed issue becomes a real Task. Work Items with no
  // recorded history yet get a realistic one derived from their own status and
  // dates, so the Transitions tab is populated exactly like a runtime-moved issue.
  const liveStatus = store.issueStatusOverrides[issue.id] ?? issue.status;
  const liveResolution =
  liveStatus === 'DONE' ?
  store.issueResolutions[issue.id] :
  undefined;
  const recordedHistory = store.issueStatusTransitions[issue.id] ?? [];
  const statusTransitions =
  recordedHistory.length > 0 ?
  recordedHistory :
  (() => {
    // Anchor the history inside the sprint window so the records read
    // like real work in that iteration (seed issues carry no creation
    // date of their own).
    const startDate = targetSprint?.startDate || issue.updatedDate;
    const endDate = targetSprint?.endDate || issue.updatedDate;
    return synthesizeTransitionHistory({
      createdAt: `${startDate}T09:00:00.000Z`,
      status: liveStatus,
      completedAt: liveStatus === 'DONE' ? `${endDate}T16:00:00.000Z` : undefined,
      updatedAt: `${endDate}T16:00:00.000Z`,
      createdById: currentUser?.id || 'u-pm-01',
      assigneeId: assigneeId,
      users
    });
  })();
  const created = store.createTask({
    projectId,
    // The issue's REAL Jira key (the board/iteration key, e.g. ECOMM-501) is
    // stored on the record so every surface shows the same key as the URL.
    issueKey: issue.key,
    sprintId: targetSprint?.id,
    parentId,
    title: issue.title,
    description: `Implementation specification and deliverables for ${issue.title} under epic ${issue.epicName}.`,
    type: issue.type === 'BUG' ? 'BUG_FIX' : issue.type === 'EPIC' ? 'EPIC' : 'TASK',
    status: liveStatus,
    resolution: liveResolution,
    priority: issue.priority,
    assigneeId: assignedUser?.id,
    createdById: currentUser?.id || 'u-pm-01',
    storyPoints: issue.storyPoints,
    dueDate: targetSprint?.endDate || '2024-09-28',
    comments: store.issueComments[issue.id] ?? [],
    attachments: issue.attachments || [],
    statusTransitions
  });
  return created.id;
};

/**
 * Task-shaped cards for the seed issues of one iteration so the Iteration Board renders
 * exactly the same work items as the Live Iteration page. These records are never
 * written to the store: status, terminal resolution and comments for them live in
 * `issueStatusOverrides`, `issueResolutions` and `issueComments`.
 */





export const buildSprintBoardTasks = (params) =>








{
  const {
    issues, storeTasks, projectId, sprintId, users,
    issueStatusOverrides = {}, issueResolutions = {}, issueAssigneeOverrides = {}
  } = params;
  const storeIds = new Set(storeTasks.map((t) => t.id));

  return issues.
  filter((issue) => !storeIds.has(issue.id)).
  map((issue) => {
    const assignee = Object.prototype.hasOwnProperty.call(issueAssigneeOverrides, issue.id) ?
    users.find((u) => u.id === issueAssigneeOverrides[issue.id]) :
    users.find((u) => u.name === issue.assigneeName);
    const status = issueStatusOverrides[issue.id] ?? issue.status;
    const resolution = status === 'DONE' ? issueResolutions[issue.id] : undefined;
    return {
      id: issue.id,
      issueKey: issue.key,
      projectId,
      sprintId,
      assigneeId: assignee?.id,
      createdById: assignee?.id || users[0]?.id || '',
      title: issue.title,
      description: '',
      epicName: issue.epicName,
      type: issue.type === 'BUG' ? 'BUG_FIX' : issue.type,
      status,
      priority: issue.priority,
      storyPoints: issue.storyPoints,
      resolution,
      resolvedAt: resolution ? new Date().toISOString() : undefined,
      tags: [],
      comments: [],
      attachments: [],
      createdAt: `${issue.updatedDate}T00:00:00.000Z`,
      updatedAt: `${issue.updatedDate}T00:00:00.000Z`,
      completedAt: status === 'DONE' ? `${issue.updatedDate}T16:00:00.000Z` : undefined
    };
  });
};

/**
 * Everything a sprint-scoped view must count: the sprint's real store Tasks plus
 * its seed issues shaped as task cards (status / resolution / comments already
 * applied from the shared override maps). Iteration Summary, Burndown, Burnup and
 * the board all read the same work-item list, so a seed-only iteration never
 * renders as empty.
 */
export const collectSprintWorkItems = (params) => {
  const { sprintId, projectId } = params;
  const store = useAppStore.getState();
  const storeTasks = store.tasks.filter((t) => t.sprintId === sprintId);
  const project = store.projects.find((p) => p.id === projectId) || null;
  const projectSprints = sortProjectSprints(store.sprints, projectId);
  if (!project || projectSprints.length === 0) return storeTasks;

  const issuesBySprint = buildSprintIssuesMap({
    tasks: store.tasks,
    users: store.users,
    project,
    projectId: project.id,
    projectKey: getIssueKeyPrefix(project) || 'PRJ',
    projectTeamMembers: buildProjectTeamMembers(project, store.teams, store.users),
    projectSprints
  });

  const seedCards = buildSprintBoardTasks({
    issues: issuesBySprint[sprintId] || [],
    storeTasks,
    projectId,
    sprintId,
    users: store.users,
    issueStatusOverrides: store.issueStatusOverrides,
    issueResolutions: store.issueResolutions,
    issueAssigneeOverrides: store.issueAssigneeOverrides
  });

  return [...storeTasks, ...seedCards];
};