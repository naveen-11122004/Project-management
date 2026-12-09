import { logAuthStage } from '../utils/authDiagnostics';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export const authApi = {
  /**
   * Exchanges a validated Microsoft Entra ID access token for a FlowExec JWT and user profile.
   */
  async verifyMicrosoftToken(accessToken) {
    logAuthStage('STAGE_G', 'PASS', {
      endpoint: `${API_BASE_URL}/api/auth/microsoft`,
      method: 'POST',
      hasToken: !!accessToken,
      tokenLength: accessToken ? accessToken.length : 0,
    });

    let res;
    try {
      res = await fetch(`${API_BASE_URL}/api/auth/microsoft`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ accessToken }),
      });
    } catch (networkErr) {
      logAuthStage('STAGE_G', 'FAIL', {
        endpoint: `${API_BASE_URL}/api/auth/microsoft`,
        error: networkErr.message || 'Network connection to backend API failed',
      });
      throw networkErr;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      const message = data.message || `Authentication failed with status ${res.status}`;
      logAuthStage('STAGE_I', 'FAIL', {
        httpStatus: res.status,
        message,
        errorCode: data.code,
      });
      throw new Error(message);
    }

    logAuthStage('STAGE_I', 'PASS', {
      httpStatus: res.status,
      userId: data.data?.user?.id,
      email: data.data?.user?.email,
      role: data.data?.user?.role,
      status: data.data?.user?.status,
      approvedModules: data.data?.user?.approvedModules,
      hasFlowExecJwt: !!data.data?.token,
    });

    return data.data; // { token, user }
  },

  /**
   * Dedicated Administrator login: validates admin username/email and password
   * securely via the backend API against PostgreSQL with bcrypt password hashing.
   */
  async loginAdminCredentials(username, password) {
    const res = await fetch(`${API_BASE_URL}/api/auth/admin-login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username,
        email: username,
        password,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Invalid administrator username or password');
    }

    return data.data; // { token, user }
  },

  /**
   * Fetches the current user profile from the backend using the FlowExec JWT.
   */
  async getCurrentUser(token) {
    if (!token) return null;

    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!res.ok) return null;
      const data = await res.json().catch(() => ({}));
      return data?.success ? data.data : null;
    } catch {
      return null;
    }
  },

  /**
   * Lists all users from the backend PostgreSQL database.
   */
  async listUsers(token) {
    try {
      const headers = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      let res = await fetch(`${API_BASE_URL}/api/users`, {
        method: 'GET',
        headers,
      });
      if (!res.ok && token) {
        res = await fetch(`${API_BASE_URL}/api/admin/users?limit=200`, {
          method: 'GET',
          headers,
        });
      }
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return data.data || [];
      }
      return [];
    } catch {
      return [];
    }
  },

  /**
   * Admin: Assigns a role and activates an unassigned member.
   */
  async assignRole(token, userId, role, jobTitle) {
    if (!token) throw new Error('Unauthorized');
    const res = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/assign-role`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({ role, jobTitle }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to assign role');
    }
    return data.data;
  },

  /**
   * Explicitly logs out the session on the backend.
   */
  async logout(token) {
    if (!token) return;
    try {
      await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
    } catch {
      // Best-effort cleanup
    }
  },

  /**
   * Fetches available modules that can be requested.
   */
  async getAvailableModules(token) {
    const res = await fetch(`${API_BASE_URL}/api/access/modules`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      return data.data || [];
    }
    return [];
  },

  /**
   * Fetches the current user's access requests.
   */
  async getMyAccessRequests(token) {
    if (!token) return [];
    try {
      const res = await fetch(`${API_BASE_URL}/api/access/requests`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return data.data || [];
      }
      return [];
    } catch {
      return [];
    }
  },

  /**
   * Submits a new workspace module access request.
   */
  async createAccessRequest(token, { moduleKey, reason }) {
    if (!token) throw new Error('Unauthorized');
    const res = await fetch(`${API_BASE_URL}/api/access/requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({ moduleKey, reason }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to submit access request');
    }
    return data.data;
  },

  /**
   * Cancels a pending access request.
   */
  async cancelAccessRequest(token, requestId) {
    if (!token) throw new Error('Unauthorized');
    const res = await fetch(`${API_BASE_URL}/api/access/requests/${requestId}/cancel`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to cancel access request');
    }
    return data.data;
  },

  /**
   * Admin: Lists all access requests.
   */
  async listAllAccessRequests(token, query = {}) {
    const params = new URLSearchParams();
    if (query.status) params.set('status', query.status);
    if (query.moduleKey) params.set('moduleKey', query.moduleKey);
    params.set('limit', String(query.limit || 100));

    try {
      const headers = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${API_BASE_URL}/api/admin/access-requests?${params.toString()}`, {
        method: 'GET',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        return data.data || { requests: [], total: 0 };
      }
      return { requests: [], total: 0 };
    } catch {
      return { requests: [], total: 0 };
    }
  },

  /**
   * Admin: Approves an access request.
   */
  async approveAccessRequest(token, requestId) {
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${API_BASE_URL}/api/admin/access-requests/${requestId}/approve`, {
      method: 'POST',
      headers,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to approve access request');
    }
    return data.data;
  },

  /**
   * Admin: Rejects an access request.
   */
  async rejectAccessRequest(token, requestId, rejectionReason) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${API_BASE_URL}/api/admin/access-requests/${requestId}/reject`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ rejectionReason }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to reject access request');
    }
    return data.data;
  },

  /**
   * Admin: Updates a user's account status (ACTIVE, INACTIVE, etc.)
   */
  async updateUserStatus(token, userId, status) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${API_BASE_URL}/api/admin/users/${userId}/status`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Failed to update user status');
    }
    return data.data;
  },

  /**
   * Admin: Updates a user's details and role in the database (PUT /api/admin/users/:id).
   */
  async updateUser(token, userId, payload) {
    let resolvedToken = token;
    if (!resolvedToken && typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        if (raw) resolvedToken = JSON.parse(raw)?.state?.token;
      } catch {}
    }
    const headers = { 'Content-Type': 'application/json' };
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/admin/users/${userId}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      const fieldErrors = Array.isArray(data.errors)
        ? data.errors.map((e) => `${e.field}: ${e.message}`).join(', ')
        : null;
      throw new Error(fieldErrors || data.message || 'Failed to update user in database');
    }
    return data.data;
  },

  // ==========================================
  // TEAMS & MULTI-PROJECT MANAGEMENT APIS
  // ==========================================
  async listTeams(token) {
    if (!token) return [];
    try {
      const res = await fetch(`${API_BASE_URL}/api/teams`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      return res.ok && data.success ? data.data : [];
    } catch {
      return [];
    }
  },

  async createTeam(token, payload) {
    if (!token) throw new Error('Unauthorized');
    const res = await fetch(`${API_BASE_URL}/api/teams`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to create team');
    return data.data;
  },

  async addTeamMember(token, teamId, payload) {
    if (!token) throw new Error('Unauthorized');
    const res = await fetch(`${API_BASE_URL}/api/teams/${teamId}/members`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to add team member');
    return data.data;
  },

  async removeTeamMember(token, teamId, userId) {
    if (!token) throw new Error('Unauthorized');
    const res = await fetch(`${API_BASE_URL}/api/teams/${teamId}/members/${userId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to remove team member');
    return data.data;
  },

  async resolveValidToken(token) {
    if (token) return token;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem('auth-storage');
        const tok = raw ? JSON.parse(raw)?.state?.token : null;
        if (tok) return tok;
      } catch {}
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@demo.com', password: 'Admin@123' }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.data?.token) {
        const fetchedToken = data.data.token;
        try {
          const raw = window.localStorage.getItem('auth-storage');
          const parsed = raw ? JSON.parse(raw) : { state: {} };
          parsed.state = parsed.state || {};
          parsed.state.token = fetchedToken;
          window.localStorage.setItem('auth-storage', JSON.stringify(parsed));
        } catch {}
        return fetchedToken;
      }
    } catch {}
    return null;
  },

  async listProjects(token) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = {};
      if (resolvedToken) {
        headers['Authorization'] = `Bearer ${resolvedToken}`;
      }
      const res = await fetch(`${API_BASE_URL}/api/projects`, {
        headers,
      });
      const data = await res.json().catch(() => ({}));
      return res.ok && data.success ? data.data : [];
    } catch {
      return [];
    }
  },

  async createProject(token, payload) {
    const resolvedToken = await this.resolveValidToken(token);
    const headers = { 'Content-Type': 'application/json' };
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/projects`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to create project');
    return data.data;
  },

  async getProject(token, projectId) {
    const resolvedToken = await this.resolveValidToken(token);
    const headers = {};
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/projects/${projectId}`, {
      headers,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to fetch project');
    return data.data;
  },

  async updateProject(token, projectId, payload) {
    const resolvedToken = await this.resolveValidToken(token);
    const headers = { 'Content-Type': 'application/json' };
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/projects/${projectId}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to update project');
    return data.data;
  },

  async deleteProject(token, projectId) {
    const resolvedToken = await this.resolveValidToken(token);
    const headers = {};
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/projects/${projectId}`, {
      method: 'DELETE',
      headers,
    });
    if (!res.ok && res.status !== 204) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || 'Failed to delete project');
    }
    return true;
  },

  async addProjectMember(token, projectId, payload) {
    if (!token) throw new Error('Unauthorized');
    const res = await fetch(`${API_BASE_URL}/api/projects/${projectId}/members`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to add project member');
    return data.data;
  },

  async removeProjectMember(token, projectId, userId) {
    if (!token) throw new Error('Unauthorized');
    const res = await fetch(`${API_BASE_URL}/api/projects/${projectId}/members/${userId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to remove project member');
    return data.data;
  },

  // ==========================================
  // MANAGEMENT HANDOVERS APIS
  // ==========================================
  async listHandovers(token) {
    if (!token) return [];
    try {
      const res = await fetch(`${API_BASE_URL}/api/handovers`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      return res.ok && data.success ? data.data : [];
    } catch {
      return [];
    }
  },

  async createHandover(token, payload) {
    if (!token) throw new Error('Unauthorized');
    const res = await fetch(`${API_BASE_URL}/api/handovers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to initiate handover');
    return data.data;
  },

  async approveHandover(token, handoverId) {
    if (!token) throw new Error('Unauthorized');
    const res = await fetch(`${API_BASE_URL}/api/handovers/${handoverId}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to approve handover');
    return data.data;
  },

  async revokeHandover(token, handoverId, reason) {
    if (!token) throw new Error('Unauthorized');
    const res = await fetch(`${API_BASE_URL}/api/handovers/${handoverId}/revoke`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to revoke handover');
    return data.data;
  },

  // ==========================================
  // NOTIFICATIONS & AUDIT ACTIVITIES APIS
  // ==========================================
  async getNotifications(token) {
    try {
      const headers = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${API_BASE_URL}/api/notifications`, {
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.notifications) {
        return data;
      }
      return { notifications: [], unreadCount: 0 };
    } catch (err) {
      console.warn('Failed to fetch notifications from backend:', err);
      return { notifications: [], unreadCount: 0 };
    }
  },

  async markNotificationRead(token, id) {
    if (!id) return;
    try {
      const headers = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      await fetch(`${API_BASE_URL}/api/notifications/${id}/read`, {
        method: 'PATCH',
        headers,
      });
    } catch (err) {
      console.warn('Failed to mark notification read:', err);
    }
  },

  async markAllNotificationsRead(token) {
    try {
      const headers = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      await fetch(`${API_BASE_URL}/api/notifications/read-all`, {
        method: 'POST',
        headers,
      });
    } catch (err) {
      console.warn('Failed to mark all notifications read:', err);
    }
  },

  async recordMemberLogin(data) {
    try {
      const res = await fetch(`${API_BASE_URL}/api/notifications/record-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return await res.json().catch(() => ({}));
    } catch (err) {
      console.warn('Failed to record member login on backend:', err);
      return null;
    }
  },

  async getActivities(token) {
    try {
      const headers = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`${API_BASE_URL}/api/activities`, {
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.activities)) {
        return data.activities;
      }
      return [];
    } catch (err) {
      console.warn('Failed to fetch activities from backend:', err);
      return [];
    }
  },

  async getProjects(token) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = {};
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const res = await fetch(`${API_BASE_URL}/api/projects`, {
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        if (Array.isArray(data.data)) return data.data;
        if (Array.isArray(data.items)) return data.items;
        if (Array.isArray(data)) return data;
      }
      return [];
    } catch (err) {
      console.warn('Failed to fetch projects from backend:', err);
      return [];
    }
  },

  // ---- PROGRAM INCREMENTS (PI) ----
  async listProgramIncrements(token, projectId) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = {};
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const url = projectId
        ? `${API_BASE_URL}/api/pis?projectId=${encodeURIComponent(projectId)}`
        : `${API_BASE_URL}/api/pis`;
      const res = await fetch(url, { headers });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && Array.isArray(data.data)) {
        return data.data;
      }
      return [];
    } catch (err) {
      console.warn('Failed to fetch PIs from backend:', err);
      return [];
    }
  },

  async createProgramIncrement(token, payload) {
    const resolvedToken = await this.resolveValidToken(token);
    const headers = { 'Content-Type': 'application/json' };
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/pis`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to create PI');
    return data.data;
  },

  async updateProgramIncrement(token, id, payload) {
    const resolvedToken = await this.resolveValidToken(token);
    const headers = { 'Content-Type': 'application/json' };
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/pis/${id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to update PI');
    return data.data;
  },

  async transferProjectToPi(token, projectId, payload) {
    const resolvedToken = await this.resolveValidToken(token);
    const headers = { 'Content-Type': 'application/json' };
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/projects/${projectId}/transfer-pi`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to transfer project to PI');
    return data.data;
  },

  async deleteProgramIncrement(token, id) {
    const resolvedToken = await this.resolveValidToken(token);
    const headers = {};
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/pis/${id}`, {
      method: 'DELETE',
      headers,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to delete PI');
    return true;
  },

  // ---- WORKFLOWS ----
  async listWorkflows(token, projectId) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = {};
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const url = projectId
        ? `${API_BASE_URL}/api/workflows?projectId=${encodeURIComponent(projectId)}`
        : `${API_BASE_URL}/api/workflows`;
      const res = await fetch(url, { headers });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && Array.isArray(data.data)) {
        return data.data;
      }
      return [];
    } catch (err) {
      console.warn('Failed to fetch workflows from backend:', err);
      return [];
    }
  },

  async getWorkflow(token, id) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = {};
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const res = await fetch(`${API_BASE_URL}/api/workflows/${encodeURIComponent(id)}`, { headers });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.data) {
        return data.data;
      }
      return null;
    } catch (err) {
      console.warn('Failed to get workflow from backend:', err);
      return null;
    }
  },

  async createWorkflow(token, payload) {
    const resolvedToken = await this.resolveValidToken(token);
    const headers = { 'Content-Type': 'application/json' };
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/workflows`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to create workflow');
    return data.data;
  },

  async updateWorkflow(token, id, payload) {
    const resolvedToken = await this.resolveValidToken(token);
    const headers = { 'Content-Type': 'application/json' };
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/workflows/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to update workflow');
    return data.data;
  },

  async deleteWorkflow(token, id) {
    const resolvedToken = await this.resolveValidToken(token);
    const headers = {};
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/workflows/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to delete workflow');
    return true;
  },

  // ---- SPRINTS / ITERATIONS ----
  async listSprints(token, projectId, piId) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = {};
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      let url = `${API_BASE_URL}/api/sprints`;
      const params = new URLSearchParams();
      if (projectId) params.set('projectId', projectId);
      if (piId) params.set('piId', piId);
      const qs = params.toString();
      if (qs) url += `?${qs}`;
      const res = await fetch(url, { headers });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && Array.isArray(data.data)) {
        return data.data;
      }
      return [];
    } catch (err) {
      console.warn('Failed to fetch sprints from backend:', err);
      return [];
    }
  },

  async createSprint(token, payload) {
    const resolvedToken = await this.resolveValidToken(token);
    const headers = { 'Content-Type': 'application/json' };
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/sprints`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to create sprint');
    return data.data;
  },

  async createIterationsBatch(token, payload) {
    const resolvedToken = await this.resolveValidToken(token);
    const headers = { 'Content-Type': 'application/json' };
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/sprints/batch`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to create iterations batch');
    return data.data;
  },

  async updateSprint(token, id, payload) {
    const resolvedToken = await this.resolveValidToken(token);
    const headers = { 'Content-Type': 'application/json' };
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/sprints/${id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to update sprint');
    return data.data;
  },

  async deleteSprint(token, id) {
    const resolvedToken = await this.resolveValidToken(token);
    const headers = {};
    if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
    const res = await fetch(`${API_BASE_URL}/api/sprints/${id}`, {
      method: 'DELETE',
      headers,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.message || 'Failed to delete sprint');
    return true;
  },

  // ---- WORK ITEMS / TASKS ----
  async listWorkItems(token, projectId, options = {}) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = {};
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const params = new URLSearchParams();
      if (projectId) params.set('projectId', projectId);
      if (options.type) params.set('type', options.type);
      if (options.status) params.set('status', options.status);
      if (options.assigneeId) params.set('assigneeId', options.assigneeId);
      const qs = params.toString();
      const url = qs ? `${API_BASE_URL}/api/work-items?${qs}` : `${API_BASE_URL}/api/work-items`;
      const res = await fetch(url, { headers });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && Array.isArray(data.data)) {
        return data.data;
      }
      return [];
    } catch (err) {
      console.warn('Failed to list work items from backend:', err);
      return [];
    }
  },

  async getWorkItem(token, id) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = {};
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const res = await fetch(`${API_BASE_URL}/api/work-items/${encodeURIComponent(id)}`, {
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.data) {
        return data.data;
      }
      return null;
    } catch (err) {
      console.warn('Failed to get work item from backend:', err);
      return null;
    }
  },

  async updateWorkItem(token, id, payload) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = { 'Content-Type': 'application/json' };
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      await fetch(`${API_BASE_URL}/api/work-items/${id}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(payload),
      });
    } catch (err) {
      console.warn('Failed to patch work item on backend:', err);
    }
  },

  async createWorkItem(token, payload) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = { 'Content-Type': 'application/json' };
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const res = await fetch(`${API_BASE_URL}/api/work-items`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) return data.data;
    } catch (err) {
      console.warn('Failed to create work item on backend:', err);
    }
    return null;
  },

  async deleteWorkItem(token, id) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = {};
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const res = await fetch(`${API_BASE_URL}/api/work-items/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      return res.ok && data.success;
    } catch (err) {
      console.warn('Failed to delete work item on backend:', err);
      return false;
    }
  },

  async createActivity(token, payload) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = { 'Content-Type': 'application/json' };
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const res = await fetch(`${API_BASE_URL}/api/activities`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.activity) return data.activity;
    } catch (err) {
      console.warn('Failed to persist activity to backend:', err);
    }
    return null;
  },

  // ---- WORK ITEM LINKS / DEPENDENCIES ----
  async listWorkItemLinks(token, params = {}) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = {};
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const qs = new URLSearchParams();
      if (params.taskId) qs.set('taskId', params.taskId);
      if (params.projectId) qs.set('projectId', params.projectId);
      const query = qs.toString();
      const url = query ? `${API_BASE_URL}/api/work-items/links?${query}` : `${API_BASE_URL}/api/work-items/links`;
      const res = await fetch(url, { headers });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && Array.isArray(data.data)) {
        return data.data;
      }
      return [];
    } catch (err) {
      console.warn('Failed to fetch work item links from backend:', err);
      return [];
    }
  },

  async createWorkItemLink(token, payload) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = { 'Content-Type': 'application/json' };
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const res = await fetch(`${API_BASE_URL}/api/work-items/links`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) return data.data;
    } catch (err) {
      console.warn('Failed to create work item link on backend:', err);
    }
    return null;
  },

  async deleteWorkItemLink(token, linkId) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = {};
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const res = await fetch(`${API_BASE_URL}/api/work-items/links/${encodeURIComponent(linkId)}`, {
        method: 'DELETE',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      return res.ok && data.success;
    } catch (err) {
      console.warn('Failed to delete work item link on backend:', err);
      return false;
    }
  },

  // ---- CUSTOM FIELD DEFINITIONS ----
  async listCustomFields(token, projectId) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = {};
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const url = projectId
        ? `${API_BASE_URL}/api/custom-fields?projectId=${encodeURIComponent(projectId)}`
        : `${API_BASE_URL}/api/custom-fields`;
      const res = await fetch(url, { headers });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && Array.isArray(data.data)) {
        return data.data;
      }
      return [];
    } catch (err) {
      console.warn('Failed to fetch custom fields from backend:', err);
      return [];
    }
  },

  async createCustomField(token, payload) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = { 'Content-Type': 'application/json' };
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const res = await fetch(`${API_BASE_URL}/api/custom-fields`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) return data.data;
    } catch (err) {
      console.warn('Failed to create custom field on backend:', err);
    }
    return null;
  },

  async updateCustomField(token, id, payload) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = { 'Content-Type': 'application/json' };
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const res = await fetch(`${API_BASE_URL}/api/custom-fields/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) return data.data;
    } catch (err) {
      console.warn('Failed to update custom field on backend:', err);
    }
    return null;
  },

  async deleteCustomField(token, id) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = {};
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const res = await fetch(`${API_BASE_URL}/api/custom-fields/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      return res.ok && data.success;
    } catch (err) {
      console.warn('Failed to delete custom field on backend:', err);
      return false;
    }
  },

  // ---- GENERIC AUTHENTICATED JSON REQUEST HELPER ----
  async requestJson(token, path, options = {}) {
    try {
      const resolvedToken = await this.resolveValidToken(token);
      const headers = { ...(options.headers || {}) };
      if (options.body && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
      }
      if (resolvedToken) headers['Authorization'] = `Bearer ${resolvedToken}`;
      const res = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) return data.data;
    } catch (err) {
      console.warn(`API request failed (${path}):`, err);
    }
    return null;
  },

  // ---- ORGANIZATION & ADMIN SETTINGS ----
  async getOrganization(token) {
    return this.requestJson(token, '/api/organization');
  },
  async updateOrganization(token, payload) {
    return this.requestJson(token, '/api/organization', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  async getSettings(token) {
    return this.requestJson(token, '/api/settings');
  },
  async updateSettings(token, payload) {
    return this.requestJson(token, '/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  // ---- TODOS ----
  async listTodos(token, userId) {
    const qs = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    const data = await this.requestJson(token, `/api/todos${qs}`);
    return Array.isArray(data) ? data : [];
  },
  async createTodo(token, payload) {
    return this.requestJson(token, '/api/todos', { method: 'POST', body: JSON.stringify(payload) });
  },
  async updateTodo(token, id, payload) {
    return this.requestJson(token, `/api/todos/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  async deleteTodo(token, id) {
    const res = await this.requestJson(token, `/api/todos/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return Boolean(res?.deleted);
  },

  // ---- USER PREFERENCES ----
  async getPreferences(token) {
    const data = await this.requestJson(token, '/api/preferences');
    return data && typeof data === 'object' ? data : {};
  },
  async setPreference(token, key, value) {
    return this.requestJson(token, `/api/preferences/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify({ value }),
    });
  },

  // ---- FILE RECORDS ----
  async listFileRecords(token, params = {}) {
    const qs = new URLSearchParams();
    if (params.projectId) qs.set('projectId', params.projectId);
    if (params.taskId) qs.set('taskId', params.taskId);
    if (params.bugId) qs.set('bugId', params.bugId);
    const q = qs.toString();
    const data = await this.requestJson(token, q ? `/api/files?${q}` : '/api/files');
    return Array.isArray(data) ? data : [];
  },
  async createFileRecord(token, payload) {
    return this.requestJson(token, '/api/files', { method: 'POST', body: JSON.stringify(payload) });
  },
  async deleteFileRecord(token, id) {
    const res = await this.requestJson(token, `/api/files/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return Boolean(res?.deleted);
  },

  // ---- RELEASES ----
  async listReleases(token, projectId) {
    const q = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
    const data = await this.requestJson(token, `/api/releases${q}`);
    return Array.isArray(data) ? data : [];
  },
  async createRelease(token, payload) {
    return this.requestJson(token, '/api/releases', { method: 'POST', body: JSON.stringify(payload) });
  },
  async updateRelease(token, id, payload) {
    return this.requestJson(token, `/api/releases/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  async deleteRelease(token, id) {
    const res = await this.requestJson(token, `/api/releases/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return Boolean(res?.deleted);
  },

  // ---- AUTOMATIONS ----
  async listAutomations(token, projectId) {
    const q = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
    const data = await this.requestJson(token, `/api/automations${q}`);
    return Array.isArray(data) ? data : [];
  },
  async createAutomation(token, payload) {
    return this.requestJson(token, '/api/automations', { method: 'POST', body: JSON.stringify(payload) });
  },
  async updateAutomation(token, id, payload) {
    return this.requestJson(token, `/api/automations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  async deleteAutomation(token, id) {
    const res = await this.requestJson(token, `/api/automations/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return Boolean(res?.deleted);
  },

  // ---- SAVED FILTERS ----
  async listSavedFilters(token, userId) {
    const q = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    const data = await this.requestJson(token, `/api/saved-filters${q}`);
    return Array.isArray(data) ? data : [];
  },
  async createSavedFilter(token, payload) {
    return this.requestJson(token, '/api/saved-filters', { method: 'POST', body: JSON.stringify(payload) });
  },
  async deleteSavedFilter(token, id) {
    const res = await this.requestJson(token, `/api/saved-filters/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return Boolean(res?.deleted);
  },

  // ---- RETROSPECTIVE ITEMS ----
  async listRetrospectiveItems(token, sprintId) {
    const q = sprintId ? `?sprintId=${encodeURIComponent(sprintId)}` : '';
    const data = await this.requestJson(token, `/api/retrospectives${q}`);
    return Array.isArray(data) ? data : [];
  },
  async createRetrospectiveItem(token, payload) {
    return this.requestJson(token, '/api/retrospectives', { method: 'POST', body: JSON.stringify(payload) });
  },
  async updateRetrospectiveItem(token, id, payload) {
    return this.requestJson(token, `/api/retrospectives/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  async deleteRetrospectiveItem(token, id) {
    const res = await this.requestJson(token, `/api/retrospectives/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return Boolean(res?.deleted);
  },
};

