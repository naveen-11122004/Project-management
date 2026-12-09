import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from './appStore';

const initialState = useAppStore.getState();
const store = () => useAppStore.getState();

beforeEach(() => {
  localStorage.clear();
  useAppStore.setState(initialState);
});

describe('sprint date handling and automation robustness', () => {
  it('getNextSprintDates safely handles empty sprints', () => {
    useAppStore.setState({ sprints: [] });
    const dates = store().getNextSprintDates('proj-test');
    expect(dates).toHaveProperty('startDate');
    expect(dates).toHaveProperty('endDate');
    expect(dates.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(dates.endDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('getNextSprintDates safely handles sprints with null, empty, or invalid endDate', () => {
    useAppStore.setState({
      sprints: [
        {
          id: 'sprint-null-dates',
          projectId: 'proj-test',
          name: '1.1',
          status: 'ACTIVE',
          startDate: null,
          endDate: null
        },
        {
          id: 'sprint-empty-dates',
          projectId: 'proj-test',
          name: '1.2',
          status: 'ACTIVE',
          startDate: '',
          endDate: ''
        },
        {
          id: 'sprint-invalid-dates',
          projectId: 'proj-test',
          name: '1.3',
          status: 'ACTIVE',
          startDate: 'invalid',
          endDate: 'not-a-date'
        }
      ]
    });

    expect(() => {
      const dates = store().getNextSprintDates('proj-test');
      expect(dates).toHaveProperty('startDate');
      expect(dates).toHaveProperty('endDate');
      expect(dates.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }).not.toThrow();
  });

  it('checkAndAutoCompleteSprints does not complete sprints with empty or null endDate', () => {
    useAppStore.setState({
      sprints: [
        {
          id: 'sprint-no-dates',
          projectId: 'proj-test',
          name: '1.1',
          status: 'ACTIVE',
          startDate: null,
          endDate: null
        },
        {
          id: 'sprint-planned',
          projectId: 'proj-test',
          name: '1.2',
          status: 'PLANNED',
          startDate: '2026-12-01',
          endDate: '2026-12-14'
        }
      ]
    });

    expect(() => {
      store().checkAndAutoCompleteSprints();
    }).not.toThrow();

    const currentSprint = store().sprints.find((s) => s.id === 'sprint-no-dates');
    expect(currentSprint.status).toBe('ACTIVE');
  });

  it('checkAndAutoStartSprints does not start planned sprints with empty or null dates', () => {
    useAppStore.setState({
      sprints: [
        {
          id: 'sprint-planned-no-dates',
          projectId: 'proj-test',
          name: '1.1',
          status: 'PLANNED',
          startDate: '',
          endDate: ''
        }
      ]
    });

    expect(() => {
      store().checkAndAutoStartSprints();
    }).not.toThrow();

    const currentSprint = store().sprints.find((s) => s.id === 'sprint-planned-no-dates');
    expect(currentSprint.status).toBe('PLANNED');
  });

  it('validateSprintOverlap handles invalid or missing dates gracefully', () => {
    useAppStore.setState({
      sprints: [
        {
          id: 's1',
          projectId: 'proj-test',
          startDate: null,
          endDate: null
        }
      ]
    });

    expect(store().validateSprintOverlap('proj-test', null, null)).toBe(false);
    expect(store().validateSprintOverlap('proj-test', '', '')).toBe(false);
    expect(store().validateSprintOverlap('proj-test', 'invalid', 'invalid')).toBe(false);
    expect(store().validateSprintOverlap('proj-test', '2026-11-01', '2026-11-14')).toBe(false);
  });
});
