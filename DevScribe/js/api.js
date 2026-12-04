/**
 * DevScribe by Kanak - Frontend REST API Client (api.js)
 * Connects the frontend UI to the Node.js / Express.js + MongoDB REST API.
 * Includes friendly connection diagnosis, OTP verification APIs, and zero-crash fallback.
 */

const isLiveOrSameOriginServer =
  window.location.protocol.startsWith('http') &&
  (window.location.port === '5000' ||
    (!window.location.hostname.includes('localhost') &&
      !window.location.hostname.includes('127.0.0.1')));

const API_CONFIG = {
  // Use relative '/api' on live deployments (Vercel/Render/Netlify) or Express port 5000
  baseUrl: isLiveOrSameOriginServer ? '/api' : 'http://localhost:5000/api',
  tokenKey: 'devscribe_jwt_token',
  isBackendAvailable: null,
  databaseProvider: null
};

const Api = {
  // --- Token Management ---
  getToken() {
    return localStorage.getItem(API_CONFIG.tokenKey) || null;
  },

  setToken(token) {
    if (token) {
      localStorage.setItem(API_CONFIG.tokenKey, token);
    } else {
      localStorage.removeItem(API_CONFIG.tokenKey);
    }
  },

  clearToken() {
    localStorage.removeItem(API_CONFIG.tokenKey);
  },

  // --- Health Check & Database Status ---
  async checkHealth() {
    try {
      const res = await fetch(`${API_CONFIG.baseUrl}/health`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        signal: AbortSignal.timeout(2500)
      });
      const data = await res.json();
      API_CONFIG.isBackendAvailable = data.status === 'ok';
      API_CONFIG.databaseProvider = data.database?.provider || 'json-fallback';
      this.updateBackendIndicator(true, data.database);
      return true;
    } catch (err) {
      API_CONFIG.isBackendAvailable = false;
      API_CONFIG.databaseProvider = null;
      this.updateBackendIndicator(false, null);
      return false;
    }
  },

  updateBackendIndicator(isOnline, dbInfo) {
    let badge = document.getElementById('api-status-badge');
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'api-status-badge';
      badge.style.position = 'fixed';
      badge.style.bottom = '0.85rem';
      badge.style.left = '0.85rem';
      badge.style.zIndex = '400';
      badge.style.padding = '0.32rem 0.72rem';
      badge.style.borderRadius = '9999px';
      badge.style.fontSize = '0.72rem';
      badge.style.fontWeight = '700';
      badge.style.display = 'inline-flex';
      badge.style.alignItems = 'center';
      badge.style.gap = '0.45rem';
      badge.style.boxShadow = '0 2px 8px rgba(0,0,0,0.3)';
      badge.style.backdropFilter = 'blur(8px)';
      badge.style.cursor = 'pointer';
      badge.style.transition = 'all 0.3s ease';
      badge.onclick = () => {
        badge.style.display = 'none';
      };
      document.body.appendChild(badge);
    }

    if (isOnline) {
      const isMongo = dbInfo && dbInfo.provider === 'mongodb';
      badge.style.background = 'rgba(16, 185, 129, 0.15)';
      badge.style.color = '#10b981';
      badge.style.border = '1px solid rgba(16, 185, 129, 0.4)';
      badge.title = isMongo
        ? `Connected to MongoDB (${dbInfo.database || 'devscribe'}) — Click to hide`
        : 'Express API Connected (Local Store) — Click to hide';
      badge.innerHTML = `<span style="width:7px;height:7px;border-radius:50%;background:#10b981;box-shadow:0 0 6px #10b981;"></span> ${
        isMongo ? 'MongoDB Connected' : 'API Connected'
      }`;
    } else {
      badge.style.background = 'rgba(245, 158, 11, 0.15)';
      badge.style.color = '#f59e0b';
      badge.style.border = '1px solid rgba(245, 158, 11, 0.4)';
      badge.title = 'Offline fallback mode active — Click to hide';
      badge.innerHTML = `<span style="width:7px;height:7px;border-radius:50%;background:#f59e0b;"></span> Offline Cache Mode`;
    }
  },

  // Helper for HTTP requests with friendly diagnostic error handling
  async request(endpoint, options = {}) {
    const url = `${API_CONFIG.baseUrl}${endpoint}`;
    const token = this.getToken();

    const headers = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...(options.headers || {})
    };

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: AbortSignal.timeout(8000)
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const apiErr = new Error(data.message || `Server responded with status ${response.status}`);
        apiErr.status = response.status;
        throw apiErr;
      }

      return data;
    } catch (err) {
      const isNetworkErr =
        err.name === 'TypeError' ||
        err.message.includes('fetch') ||
        err.message.includes('network') ||
        err.message.includes('Failed to fetch') ||
        err.name === 'TimeoutError';

      if (isNetworkErr) {
        const diagnosticErr = new Error(
          `Cannot reach Node.js server at http://localhost:5000. Please start the server by double-clicking 'start.bat' or running 'npm start'.`
        );
        diagnosticErr.isOffline = true;
        console.warn(`[DevScribe API] Server offline at ${url}:`, err.message);
        throw diagnosticErr;
      }

      console.warn(`[DevScribe API] Call to ${endpoint} returned error:`, err.message);
      throw err;
    }
  },

  // ==========================================================================
  // 1. OTP Verification APIs
  // ==========================================================================
  async sendOtp(name, email, password) {
    return await this.request('/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ name, email, password })
    });
  },

  async verifyOtp(payload) {
    const result = await this.request('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    if (result.token) {
      this.setToken(result.token);
    }
    return result;
  },

  // ==========================================================================
  // 2. User Registration API
  // ==========================================================================
  async register(name, email, password, avatar = null, bio = null) {
    const result = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, avatar, bio })
    });

    if (result.token) {
      this.setToken(result.token);
    }
    return result;
  },

  // ==========================================================================
  // 3. User Login API
  // ==========================================================================
  async login(email, password) {
    const result = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    if (result.token) {
      this.setToken(result.token);
    }
    return result;
  },

  async getMe() {
    return await this.request('/auth/me', { method: 'GET' });
  },

  async updateProfile(profileData) {
    return await this.request('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData)
    });
  },

  async logout() {
    try {
      if (this.getToken()) {
        await this.request('/auth/logout', { method: 'POST' });
      }
    } catch (err) {
      // Clear local token regardless of network state
    } finally {
      this.clearToken();
    }
  },

  // ==========================================================================
  // 4. Create Blog API
  // ==========================================================================
  async createPost(postData) {
    return await this.request('/posts', {
      method: 'POST',
      body: JSON.stringify(postData)
    });
  },

  // ==========================================================================
  // 5. Get All Posts API (from Database)
  // ==========================================================================
  async getPosts(params = {}) {
    const query = new URLSearchParams(params).toString();
    const endpoint = query ? `/posts?${query}` : '/posts';
    const result = await this.request(endpoint, { method: 'GET' });
    return result.posts || [];
  },

  // ==========================================================================
  // 5b. Get Logged-In User's Dashboard Posts (Private JWT Route)
  // ==========================================================================
  async getMyPosts(params = {}) {
    const query = new URLSearchParams(params).toString();
    const endpoint = query ? `/posts/my?${query}` : '/posts/my';
    return await this.request(endpoint, { method: 'GET' });
  },

  // ==========================================================================
  // 6. Get Individual Blog Post Details API (from Database)
  // ==========================================================================
  async getPostById(id) {
    const result = await this.request(`/posts/${encodeURIComponent(id)}`, {
      method: 'GET'
    });
    return result.post || null;
  },

  // ==========================================================================
  // 7. Update Post API
  // ==========================================================================
  async updatePost(id, postData) {
    return await this.request(`/posts/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(postData)
    });
  },

  // ==========================================================================
  // 8. Delete Post API
  // ==========================================================================
  async deletePost(id) {
    return await this.request(`/posts/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    });
  },

  // ==========================================================================
  // 9. Add Reaction API
  // ==========================================================================
  async reactToPost(id, reaction) {
    return await this.request(`/posts/${encodeURIComponent(id)}/react`, {
      method: 'POST',
      body: JSON.stringify({ reaction })
    });
  },

  // ==========================================================================
  // 10. Add Comment API
  // ==========================================================================
  async addComment(id, author, text) {
    return await this.request(`/posts/${encodeURIComponent(id)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ author, text })
    });
  }
};

// Check backend health on page load
document.addEventListener('DOMContentLoaded', () => {
  Api.checkHealth();
});
