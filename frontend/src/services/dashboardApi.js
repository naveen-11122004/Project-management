const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export const dashboardApi = {
  /**
   * Fetches complete home page & dashboard analytics live from PostgreSQL backend.
   */
  async getDashboardData(token) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(`${API_BASE_URL}/api/dashboard`, {
      method: 'GET',
      headers,
    });

    if (!res.ok) {
      throw new Error(`Failed to fetch dashboard data: ${res.status}`);
    }

    const json = await res.json();
    return json.data;
  },

  /**
   * Fetches work items (tasks, bugs, stories) from backend.
   */
  async listWorkItems(params = {}) {
    const query = new URLSearchParams(params).toString();
    const url = `${API_BASE_URL}/api/work-items${query ? `?${query}` : ''}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch work items: ${res.status}`);
    const json = await res.json();
    return json.data;
  },

  /**
   * Fetches all users from PostgreSQL.
   */
  async listUsers() {
    const res = await fetch(`${API_BASE_URL}/api/users`);
    if (!res.ok) throw new Error(`Failed to fetch users: ${res.status}`);
    const json = await res.json();
    return json.data;
  },
};
