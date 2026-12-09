import { describe, it, expect, beforeEach } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

Object.assign(globalThis, { location: { origin: 'http://localhost:5173', pathname: '/member/tasks/ECOMM-501' } });

const { useAuthStore } = await import('../../store/authStore');
const { useAppStore } = await import('../../store/appStore');
const { IssueDetailsPage } = await import('./IssueDetailsPage');

describe('Updated Task Details Page (Screenshots 1 & 2)', () => {
  beforeEach(() => {
    useAuthStore.setState({
      isAuthenticated: true,
      currentUser: {
        id: 'u-priya-kumar',
        name: 'Priya Kumar',
        role: 'MEMBER',
        organizationId: 'org-001',
      },
    });
  });

  it('renders updated task details page matching screenshots 1 & 2', () => {
    const html = renderToStaticMarkup(
      h(
        MemoryRouter,
        { initialEntries: ['/member/tasks/ECOMM-501'] },
        h(
          Routes,
          null,
          h(Route, { path: '/member/tasks/:issueKey', element: h(IssueDetailsPage) })
        )
      )
    );

    // 1. Header: Breadcrumb, Issue Key, Title
    expect(html).toContain('E-Commerce Platform');
    expect(html).toContain('ECOMM-501');
    expect(html).toContain('Shopping Cart Redis Caching &amp; Guest Session Merge on Login');

    // 2. Action buttons: Workflow, Share, Export
    expect(html).toContain('Workflow');
    expect(html).toContain('Share');
    expect(html).toContain('Export');

    // 3. Inline metadata row
    expect(html).toContain('Priority:');
    expect(html).toContain('PI:');
    expect(html).toContain('Sprint:');
    expect(html).toContain('Epic:');

    // 4. Main Tabs row
    expect(html).toContain('Overview &amp; Details');
    expect(html).toContain('Linked Work Items');
    expect(html).toContain('Transitions &amp; Lifecycle');
    expect(html).toContain('Comments');

    // 5. Details Section: Details header, fields count, Add Field button
    expect(html).toContain('Details');
    expect(html).toContain('fields');
    expect(html).toContain('Add Field');

    // 6. Two-Column Field Layout
    expect(html).toContain('Reporter');
    expect(html).toContain('Sprint &amp; Release');
    expect(html).toContain('Estimation / Points');
    expect(html).toContain('Category');
    expect(html).toContain('Project Category');
    expect(html).toContain('Lifecycle &amp; Timing');
    expect(html).toContain('Blocked By');
    expect(html).toContain('Bug Severity');
    expect(html).toContain('Bug Environment');
    expect(html).toContain('Reproducible');
    expect(html).toContain('Plugins Used');
    expect(html).toContain('Root Cause of Bug');
    expect(html).toContain('Functionality Issue');
    expect(html).toContain('Data Quality');

    // 7. Work Item Description section
    expect(html).toContain('Work Item Description');
    expect(html).toContain('Edit');
    expect(html).toContain('Click to edit');

    // 8. Test Case / Acceptance Criteria section
    expect(html).toContain('Test Case / Acceptance Criteria');
    expect(html).toContain('+ Add Criteria');
    expect(html).toContain('Passed');
    expect(html).toContain('Pending');
  });

  it('renders dynamically for other task IDs such as ECOMM-525 or ET-100', () => {
    const html = renderToStaticMarkup(
      h(
        MemoryRouter,
        { initialEntries: ['/member/tasks/ECOMM-525'] },
        h(
          Routes,
          null,
          h(Route, { path: '/member/tasks/:issueKey', element: h(IssueDetailsPage) })
        )
      )
    );

    expect(html).toContain('ECOMM-525');
    expect(html).toContain('Overview &amp; Details');
    expect(html).toContain('Details');
    expect(html).toContain('Work Item Description');
    expect(html).toContain('Test Case / Acceptance Criteria');
  });
});
