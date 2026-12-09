import { describe, it, expect } from 'vitest';
import {
  matchesWorkItemQuery,
  matchesIterationQuery,
  matchesQueryTokens,
  isKeyQuery,
  matchesIssueKey,
  filterWorkItemList,
} from './querySearch';

describe('Intelligent Query Search Utility', () => {
  const issue500 = {
    id: 'task-050',
    key: 'ECOMM-500',
    title: 'Product Catalog Faceted Filter Engine',
    epicName: 'Search & Discovery',
    releaseTag: 'ECOMM PI24',
    assigneeName: 'Priya Sharma',
    status: 'DONE',
    type: 'STORY',
    priority: 'HIGH',
    storyPoints: 5,
  };

  const issue502 = {
    id: 'task-052',
    key: 'ECOMM-502',
    title: 'Checkout Multi-Step Shipping Address & Tax Rates Engine',
    epicName: 'Checkout & Cart',
    releaseTag: 'ECOMM PI24',
    assigneeName: 'Suresh Raina',
    status: 'DONE',
    type: 'STORY',
    priority: 'HIGH',
    storyPoints: 5,
  };

  const issue525 = {
    id: 'task-057',
    key: 'ECOMM-525',
    title: 'Checkout Funnel Analytics Event Tracking',
    epicName: 'Checkout & Cart',
    releaseTag: 'ECOMM PI24',
    assigneeName: 'Priya Sharma',
    status: 'IN_PROGRESS',
    type: 'TASK',
    priority: 'MEDIUM',
    storyPoints: 5,
  };

  const issue526 = {
    id: 'task-058',
    key: 'ECOMM-526',
    title: 'Saved Cards Vault UI & Tokenization',
    epicName: 'Product Catalog',
    releaseTag: 'ECOMM PI24',
    assigneeName: 'Priya Sharma',
    status: 'TODO',
    type: 'STORY',
    priority: 'HIGH',
    storyPoints: 5,
  };

  const issue8500 = {
    id: 'gen-ECOMM-0-0',
    key: 'ECOMM-8500',
    title: 'Product Search Algolia Indexing & Autocomplete',
    epicName: 'Search & Discovery',
    releaseTag: 'ECOMM PI24',
    assigneeName: 'Priya Sharma',
    status: 'DONE',
    type: 'TASK',
    priority: 'HIGH',
    storyPoints: 3,
  };

  const issue8501 = {
    id: 'gen-ECOMM-0-1',
    key: 'ECOMM-8501',
    title: 'Shopping Cart Redis Caching & Guest Session Merge',
    epicName: 'Checkout & Cart',
    releaseTag: 'ECOMM PI24',
    assigneeName: 'Elena Rostova',
    status: 'IN_PROGRESS',
    type: 'TASK',
    priority: 'MEDIUM',
    storyPoints: 5,
  };

  const issueList = [issue500, issue502, issue525, issue526, issue8500, issue8501];

  describe('Key query helper functions', () => {
    it('correctly identifies key queries', () => {
      expect(isKeyQuery('525')).toBe(true);
      expect(isKeyQuery('502')).toBe(true);
      expect(isKeyQuery('ECOMM-525')).toBe(true);
      expect(isKeyQuery('key:525')).toBe(true);
      expect(isKeyQuery('key = 8500')).toBe(true);
      expect(isKeyQuery('status:Done')).toBe(false);
      expect(isKeyQuery('Priya')).toBe(false);
    });

    it('matches numeric suffixes and full keys', () => {
      expect(matchesIssueKey('ECOMM-525', 'task-057', '525')).toBe(true);
      expect(matchesIssueKey('ECOMM-502', 'task-052', '502')).toBe(true);
      expect(matchesIssueKey('ECOMM-525', 'task-057', 'ECOMM-525')).toBe(true);
      expect(matchesIssueKey('ECOMM-525', 'task-057', '502')).toBe(false);
      expect(matchesIssueKey('ECOMM-1525', 'task-999', '525')).toBe(false);
    });
  });

  describe('User Requirement: 525 and 502 display both', () => {
    it('matches BOTH issue 525 and issue 502 when querying "525 and 502"', () => {
      const query = '525 and 502';
      expect(matchesWorkItemQuery(issue525, query)).toBe(true);
      expect(matchesWorkItemQuery(issue502, query)).toBe(true);
      expect(matchesWorkItemQuery(issue500, query)).toBe(false);
      expect(matchesWorkItemQuery(issue8500, query)).toBe(false);
    });

    it('matches full keys with AND: "ECOMM-525 and ECOMM-502"', () => {
      const query = 'ECOMM-525 and ECOMM-502';
      expect(matchesWorkItemQuery(issue525, query)).toBe(true);
      expect(matchesWorkItemQuery(issue502, query)).toBe(true);
      expect(matchesWorkItemQuery(issue8500, query)).toBe(false);
    });

    it('matches 8500 and 8501: "8500 and 8501"', () => {
      const query = '8500 and 8501';
      expect(matchesWorkItemQuery(issue8500, query)).toBe(true);
      expect(matchesWorkItemQuery(issue8501, query)).toBe(true);
      expect(matchesWorkItemQuery(issue525, query)).toBe(false);
    });

    it('matches comma-separated keys: "525, 502"', () => {
      const query = '525, 502';
      expect(matchesWorkItemQuery(issue525, query)).toBe(true);
      expect(matchesWorkItemQuery(issue502, query)).toBe(true);
      expect(matchesWorkItemQuery(issue500, query)).toBe(false);
    });
  });

  describe('User Requirement: "priya and 502" must return output', () => {
    it('matches BOTH Priya items AND issue 502 when querying "priya and 502"', () => {
      const query = 'priya and 502';
      // 502 is assigned to Suresh, but matches the 502 key!
      expect(matchesWorkItemQuery(issue502, query)).toBe(true);
      // 525, 500, 526 are assigned to Priya!
      expect(matchesWorkItemQuery(issue525, query)).toBe(true);
      expect(matchesWorkItemQuery(issue500, query)).toBe(true);
      expect(matchesWorkItemQuery(issue526, query)).toBe(true);
      // 8501 is assigned to Elena and not 502 -> false
      expect(matchesWorkItemQuery(issue8501, query)).toBe(false);
    });

    it('filterWorkItemList returns Priya items AND 502 for "priya and 502"', () => {
      const results = filterWorkItemList(issueList, 'priya and 502');
      const keys = results.map((r) => r.key);
      expect(keys).toContain('ECOMM-502');
      expect(keys).toContain('ECOMM-525');
      expect(keys).toContain('ECOMM-500');
      expect(keys).toContain('ECOMM-526');
      expect(keys).not.toContain('ECOMM-8501');
    });

    it('filterWorkItemList returns output for multi-assignee combination "priya and suresh"', () => {
      const results = filterWorkItemList(issueList, 'priya and suresh');
      const keys = results.map((r) => r.key);
      expect(keys).toContain('ECOMM-502'); // Suresh
      expect(keys).toContain('ECOMM-525'); // Priya
    });

    it('filterWorkItemList returns output for multi-status combination "done and in progress"', () => {
      const results = filterWorkItemList(issueList, 'done and in progress');
      const keys = results.map((r) => r.key);
      expect(keys).toContain('ECOMM-500'); // Done
      expect(keys).toContain('ECOMM-525'); // In Progress
    });

    it('filterWorkItemList returns output for multi-component combination "search and checkout"', () => {
      const results = filterWorkItemList(issueList, 'search and checkout');
      const keys = results.map((r) => r.key);
      expect(keys).toContain('ECOMM-500'); // Search & Discovery
      expect(keys).toContain('ECOMM-502'); // Checkout & Cart
    });
  });

  describe('5 Core Fields Support (assignee, component, status, key number, summary)', () => {
    it('1. Assignee field matching', () => {
      expect(matchesWorkItemQuery(issue500, 'assignee: Priya')).toBe(true);
      expect(matchesWorkItemQuery(issue500, 'assignee: "Priya Sharma"')).toBe(true);
      expect(matchesWorkItemQuery(issue502, 'assignee: Suresh')).toBe(true);
      expect(matchesWorkItemQuery(issue500, 'assignee: Alex')).toBe(false);
    });

    it('2. Component / Epic field matching', () => {
      expect(matchesWorkItemQuery(issue500, 'component: Search')).toBe(true);
      expect(matchesWorkItemQuery(issue500, 'epic: "Search & Discovery"')).toBe(true);
      expect(matchesWorkItemQuery(issue525, 'component: Checkout')).toBe(true);
      expect(matchesWorkItemQuery(issue525, 'component: Search')).toBe(false);
    });

    it('3. Status field matching (with normalization)', () => {
      expect(matchesWorkItemQuery(issue500, 'status: Done')).toBe(true);
      expect(matchesWorkItemQuery(issue500, 'status: DONE')).toBe(true);
      expect(matchesWorkItemQuery(issue525, 'status: "In Progress"')).toBe(true);
      expect(matchesWorkItemQuery(issue525, 'status: in_progress')).toBe(true);
      expect(matchesWorkItemQuery(issue500, 'status: in_progress')).toBe(false);
    });

    it('4. Key number field matching', () => {
      expect(matchesWorkItemQuery(issue525, 'key: 525')).toBe(true);
      expect(matchesWorkItemQuery(issue502, 'key = 502')).toBe(true);
      expect(matchesWorkItemQuery(issue8500, 'key: ECOMM-8500')).toBe(true);
      expect(matchesWorkItemQuery(issue525, 'key: 502')).toBe(false);
    });

    it('5. Summary field matching', () => {
      expect(matchesWorkItemQuery(issue8500, 'summary: Algolia')).toBe(true);
      expect(matchesWorkItemQuery(issue8500, 'summary: "Product Search"')).toBe(true);
      expect(matchesWorkItemQuery(issue8501, 'summary: Redis')).toBe(true);
      expect(matchesWorkItemQuery(issue8501, 'summary: Algolia')).toBe(false);
    });

    it('Cross-field AND queries combining all 5 fields', () => {
      const comboQuery = 'assignee: Priya and component: Search and status: Done and summary: Algolia and 8500';
      expect(matchesWorkItemQuery(issue8500, comboQuery)).toBe(true);
      expect(matchesWorkItemQuery(issue8501, comboQuery)).toBe(false);
    });

    it('Natural AND queries without field prefixes', () => {
      expect(matchesWorkItemQuery(issue8500, 'Priya and Search and Done')).toBe(true);
      expect(matchesWorkItemQuery(issue8500, 'Priya and 8500 and Done')).toBe(true);
      expect(matchesWorkItemQuery(issue8501, 'Elena and Redis')).toBe(true);
      expect(matchesWorkItemQuery(issue8501, 'Elena and Algolia')).toBe(false);
    });
  });

  describe('Iteration Query Support', () => {
    const sampleSprint = {
      id: 'spr-008',
      iterationNumber: '1.4',
      name: 'ECOMM 4.0',
      status: 'ACTIVE',
      goal: 'Checkout polish, accessibility compliance',
      startDate: '2024-09-01',
      endDate: '2024-09-15',
    };

    it('matches iteration queries with AND', () => {
      expect(matchesIterationQuery(sampleSprint, '1.4 and ACTIVE', '1.4')).toBe(true);
      expect(matchesIterationQuery(sampleSprint, 'ECOMM and Checkout', '1.4')).toBe(true);
      expect(matchesIterationQuery(sampleSprint, '1.4 and PLANNED', '1.4')).toBe(false);
    });
  });
});
