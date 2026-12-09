import * as XLSX from 'xlsx';
import { displayStatusLabel } from './roleUtils';

export function exportProjectToExcel({ project, tasks = [], sprints = [], pis = [], users = [], options = {} }) {
  const wb = XLSX.utils.book_new();

  // 1. PROJECT OVERVIEW SHEET
  const teamLead = users.find((u) => u.id === project.teamLeaderId);
  const projectTasks = tasks.filter((t) => t.projectId === project.id);
  const doneTasks = projectTasks.filter((t) => t.status === 'DONE');
  const totalSP = projectTasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
  const doneSP = doneTasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0);

  const overviewData = [
    ['PROPERTY', 'VALUE'],
    ['Project Name', project.name],
    ['Project Key', project.key || ''],
    ['Status', project.status || 'ACTIVE'],
    ['Category', project.category || 'Software Development'],
    ['Team Leader', teamLead ? `${teamLead.name} (${teamLead.email})` : 'Unassigned'],
    ['Start Date', project.startDate || '-'],
    ['Target / End Date', project.targetDate || project.endDate || '-'],
    ['Progress / Completion Rate', `${project.progress || 0}%`],
    ['Total Work Items', projectTasks.length],
    ['Completed Work Items', doneTasks.length],
    ['Remaining Work Items', projectTasks.length - doneTasks.length],
    ['Total Story Points', totalSP],
    ['Completed Story Points', doneSP],
    ['Total Sprints / Iterations', sprints.filter((s) => s.projectId === project.id).length],
    ['Description', project.description || 'No description provided.'],
    ['Exported At', new Date().toLocaleString()]
  ];
  const wsOverview = XLSX.utils.aoa_to_sheet(overviewData);
  wsOverview['!cols'] = [{ wch: 28 }, { wch: 60 }];
  XLSX.utils.book_append_sheet(wb, wsOverview, 'Project Overview');

  // 2. SPRINTS & MILESTONES SHEET
  const projectSprints = sprints.filter((s) => s.projectId === project.id);
  const sprintRows = projectSprints.map((s) => {
    const sTasks = projectTasks.filter((t) => t.sprintId === s.id);
    const sDone = sTasks.filter((t) => t.status === 'DONE');
    const sPi = pis.find((p) => p.id === s.piId);
    return {
      'PI / Program Increment': sPi ? sPi.title || sPi.name : '-',
      'Sprint Name': s.name,
      'Status': s.status,
      'Start Date': s.startDate || '-',
      'End Date': s.endDate || '-',
      'Total Tasks': sTasks.length,
      'Completed Tasks': sDone.length,
      'Completion %': sTasks.length > 0 ? `${Math.round((sDone.length / sTasks.length) * 100)}%` : '0%',
      'Sprint Goal': s.goal || 'Not specified'
    };
  });
  if (sprintRows.length > 0) {
    const wsSprints = XLSX.utils.json_to_sheet(sprintRows);
    wsSprints['!cols'] = [
      { wch: 24 }, { wch: 20 }, { wch: 14 }, { wch: 14 }, { wch: 14 },
      { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 45 }
    ];
    XLSX.utils.book_append_sheet(wb, wsSprints, 'Sprints & Milestones');
  }

  // 3. WORK ITEMS / TASKS SHEET
  const taskRows = projectTasks.map((t) => {
    const assignee = users.find((u) => u.id === t.assigneeId);
    const reporter = users.find((u) => u.id === (t.reporterId || t.createdById));
    const sprint = sprints.find((s) => s.id === t.sprintId);
    return {
      'Key': t.issueKey || t.id.substring(0, 10),
      'Title': t.title,
      'Type': t.type,
      'Status': displayStatusLabel(t) || t.status,
      'Priority': t.priority || 'MEDIUM',
      'Story Points': t.storyPoints ?? '-',
      'Estimated Hours': t.estimatedHours ?? '-',
      'Assignee': assignee ? assignee.name : 'Unassigned',
      'Reporter': reporter ? reporter.name : 'Unassigned',
      'Sprint': sprint ? sprint.name : 'Backlog',
      'Category': t.category || '-',
      'Modules': (t.components && t.components.length > 0) ? t.components.join(', ') : '-',
      'Bug Severity': t.severity || '-',
      'Bug Environment': t.environment || '-',
      'Reproducible': t.reproducible || '-',
      'Blocked By': t.blockedBy || '-',
      'Root Cause': t.rootCause || '-',
      'Data Quality': t.dataQuality || '-',
      'Due Date': t.dueDate || '-',
      'Created Date': t.createdAt ? new Date(t.createdAt).toLocaleDateString() : '-'
    };
  });
  if (taskRows.length > 0) {
    const wsTasks = XLSX.utils.json_to_sheet(taskRows);
    wsTasks['!cols'] = [
      { wch: 14 }, { wch: 42 }, { wch: 12 }, { wch: 16 }, { wch: 12 },
      { wch: 14 }, { wch: 16 }, { wch: 20 }, { wch: 20 }, { wch: 18 },
      { wch: 25 }, { wch: 25 }, { wch: 16 }, { wch: 16 }, { wch: 16 },
      { wch: 25 }, { wch: 35 }, { wch: 22 }, { wch: 14 }, { wch: 14 }
    ];
    XLSX.utils.book_append_sheet(wb, wsTasks, 'Work Items');
  }

  // 4. ACCEPTANCE CRITERIA SHEET (if selected / available)
  if (options.includeAcceptanceCriteria !== false) {
    const acRows = [];
    projectTasks.forEach((t) => {
      if (t.acceptanceCriteria && Array.isArray(t.acceptanceCriteria) && t.acceptanceCriteria.length > 0) {
        t.acceptanceCriteria.forEach((ac, idx) => {
          acRows.push({
            'Issue Key': t.issueKey || t.id.substring(0, 10),
            'Task Title': t.title,
            'Step / ID': ac.id || `#${idx + 1}`,
            'Acceptance Criteria': ac.text || ac.title || '',
            'Status': ac.completed ? 'Passed / Completed' : 'Pending Verification'
          });
        });
      }
    });

    if (acRows.length > 0) {
      const wsAC = XLSX.utils.json_to_sheet(acRows);
      wsAC['!cols'] = [
        { wch: 14 }, { wch: 35 }, { wch: 12 }, { wch: 60 }, { wch: 22 }
      ];
      XLSX.utils.book_append_sheet(wb, wsAC, 'Acceptance Criteria');
    }
  }

  // Download the generated Excel file
  const safeName = (project.key || project.name || 'Project').replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `${safeName}_Project_Details_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}
