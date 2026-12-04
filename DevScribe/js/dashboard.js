/**
 * DevScribe by Kanak - Private Author Dashboard Logic (dashboard.js)
 * - Enforces JWT session authentication & protects private dashboard route
 * - Retrieves & displays ONLY the logged-in user's own blogs & metrics
 * - Provides User Profile view/editing (PUT /api/auth/profile) and Logout
 */

let activeDashboardTab = "all";
let dashSearchQuery = "";
let dashCategoryFilter = "All";
let storyPendingDeleteId = null;
let myStories = [];
let pendingProfileAvatar = null;

document.addEventListener("DOMContentLoaded", async () => {
  const user = await Storage.verifySession();
  if (!user) {
    showToast("Session required. Redirecting to Sign In...", "info");
    setTimeout(() => {
      window.location.replace("login.html?redirect=dashboard.html");
    }, 300);
    return;
  }

  setupDashboardTabs();
  setupDashboardFilters();
  setupProfileAvatarPicker();
  await loadDashboardData(user);
});

async function loadDashboardData(user) {
  let loadedFromPrivateApi = false;

  if (Api.getToken()) {
    try {
      const res = await Api.getMyPosts();
      if (res && Array.isArray(res.posts)) {
        myStories = res.posts;
        loadedFromPrivateApi = true;
      }
    } catch (err) {
      if (err.status === 401) {
        Storage.clearUser();
        showToast("Your login session expired. Please sign in again.", "error");
        setTimeout(() => {
          window.location.replace("login.html?redirect=dashboard.html");
        }, 500);
        return;
      }
      console.warn("Private dashboard API unavailable, using local user filter:", err.message);
    }
  }

  if (!loadedFromPrivateApi) {
    myStories = filterStoriesForUser(Storage.getStories(), user);
  }

  renderDashboard();
}

function filterStoriesForUser(stories, user) {
  if (!user) return [];
  return stories.filter((s) => {
    if (s.author && s.author.id && user.id) {
      return s.author.id === user.id;
    }
    if (s.author && s.author.handle && user.handle) {
      return s.author.handle.toLowerCase() === user.handle.toLowerCase();
    }
    return s.author && s.author.name && user.name && s.author.name.toLowerCase() === user.name.toLowerCase();
  });
}

function renderDashboard() {
  const user = Storage.getUser();
  if (!user) return;

  renderAuthorBanner(user);
  renderMetrics(myStories);
  renderStoriesTable(myStories);
}

function renderAuthorBanner(user) {
  const avatarImg = document.getElementById("dash-avatar-img");
  const nameEl = document.getElementById("dash-author-name");
  const handleEl = document.getElementById("dash-author-handle");
  const emailEl = document.getElementById("dash-author-email");
  const joinedEl = document.getElementById("dash-author-joined");
  const bioEl = document.getElementById("dash-author-bio");
  const headingEl = document.getElementById("dash-stories-heading");

  if (avatarImg) avatarImg.src = user.avatar || "assets/kanak.jpg";
  if (nameEl) {
    nameEl.innerHTML = `${escapeHtml(user.name)} <span class="badge badge-emerald">${escapeHtml(
      user.role || "Verified Author"
    )}</span>`;
  }
  if (handleEl) handleEl.textContent = user.handle || `@${user.name.toLowerCase().replace(/\s+/g, "_")}`;
  if (emailEl) emailEl.textContent = user.email || "";
  if (joinedEl) joinedEl.textContent = `Joined ${formatDate(user.createdAt)}`;
  if (bioEl) bioEl.textContent = user.bio || "Author and developer on DevScribe.";
  if (headingEl) headingEl.textContent = `${user.name}'s Blogs & Drafts`;
}

function renderMetrics(stories) {
  const totalCount = stories.length;
  const totalViews = stories.reduce((sum, s) => sum + (s.views || 0), 0);
  const totalReactions = stories.reduce((sum, s) => {
    const rx = s.reactions || {};
    return sum + (rx.fire || 0) + (rx.insight || 0) + (rx.shipped || 0) + (rx.relatable || 0);
  }, 0);
  const totalComments = stories.reduce((sum, s) => sum + ((s.comments && s.comments.length) || 0), 0);

  document.getElementById("stat-total-stories").textContent = totalCount;
  document.getElementById("stat-total-views").textContent = totalViews.toLocaleString();
  document.getElementById("stat-total-reactions").textContent = totalReactions.toLocaleString();
  document.getElementById("stat-total-comments").textContent = totalComments.toLocaleString();
}

function setupDashboardTabs() {
  document.querySelectorAll(".dash-tab-btn, .tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".dash-tab-btn, .tab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeDashboardTab = btn.getAttribute("data-tab");
      renderStoriesTable(myStories);
    });
  });
}

function setupDashboardFilters() {
  const searchInput = document.getElementById("dash-search-input");
  const catSelect = document.getElementById("dash-category-filter");

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      dashSearchQuery = e.target.value;
      renderStoriesTable(myStories);
    });
  }

  if (catSelect) {
    catSelect.addEventListener("change", (e) => {
      dashCategoryFilter = e.target.value;
      renderStoriesTable(myStories);
    });
  }
}

function renderStoriesTable(stories) {
  const tbody = document.getElementById("stories-table-body");
  if (!tbody) return;

  let filtered = [...stories];

  if (activeDashboardTab === "published") {
    filtered = filtered.filter((s) => s.status === "published");
  } else if (activeDashboardTab === "draft") {
    filtered = filtered.filter((s) => s.status === "draft");
  }

  if (dashCategoryFilter && dashCategoryFilter !== "All") {
    filtered = filtered.filter(
      (s) => (s.category || "").toLowerCase() === dashCategoryFilter.toLowerCase()
    );
  }

  if (dashSearchQuery.trim() !== "") {
    const q = dashSearchQuery.trim().toLowerCase();
    filtered = filtered.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        (s.tags && s.tags.some((t) => t.toLowerCase().includes(q)))
    );
  }

  if (filtered.length === 0) {
    const emptyMsg =
      stories.length === 0
        ? "You haven't written any blogs yet."
        : "No matching stories found in this filter.";
    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: center; padding: 3rem 1rem; color: var(--text-muted);">
          ${emptyMsg} <a href="create-blog.html" style="color: var(--accent-primary); font-weight: 600;">Write your story &rarr;</a>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map((story) => {
      const rx = story.reactions || {};
      const totalRx = (rx.fire || 0) + (rx.insight || 0) + (rx.shipped || 0) + (rx.relatable || 0);
      const commentCount = (story.comments && story.comments.length) || 0;
      const isPub = story.status === "published";
      const detailUrl = `blog.html?id=${encodeURIComponent(story.id)}`;

      return `
      <tr>
        <td>
          <div style="font-weight: 700; color: var(--text-main); font-size: 0.95rem; margin-bottom: 0.2rem;">
            <a href="${detailUrl}" style="color: inherit;">${escapeHtml(story.title)}</a>
          </div>
          <div style="font-size: 0.78rem; color: var(--text-muted);">
            Category: <span style="color: var(--text-secondary);">${escapeHtml(story.category || "General")}</span> &bull;
            ${formatDate(story.createdAt)} &bull; ${escapeHtml(story.readTime || "3 min")}
          </div>
        </td>
        <td>
          <span class="badge ${isPub ? "badge-emerald" : "badge-amber"}">
            ${isPub ? "Published" : "Draft"}
          </span>
        </td>
        <td style="color: var(--text-secondary); font-size: 0.88rem;">
          ${(story.views || 0).toLocaleString()}
        </td>
        <td style="color: var(--accent-primary); font-weight: 600; font-size: 0.88rem;">
          🔥 ${totalRx} &bull; 💬 ${commentCount}
        </td>
        <td>
          <div class="table-actions-cluster">
            <a href="${detailUrl}" class="action-btn-icon" title="View Blog Details">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
            </a>
            <a href="create-blog.html?id=${encodeURIComponent(story.id)}" class="action-btn-icon" title="Edit Story">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
            </a>
            <button class="action-btn-icon delete-btn" title="Delete Story" onclick="openDeleteDialog('${escapeHtml(story.id)}')">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            </button>
          </div>
        </td>
      </tr>
    `;
    })
    .join("");
}

// ============================================================================
// User Profile Edit Modal Logic (Connected to PUT /api/auth/profile)
// ============================================================================
function setupProfileAvatarPicker() {
  const fileInput = document.getElementById("profile-avatar-file");
  const preview = document.getElementById("profile-modal-avatar-preview");
  const hint = document.getElementById("profile-avatar-hint");
  if (!fileInput) return;

  fileInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Please select a valid image file.", "error");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast("Image must be smaller than 5MB.", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      pendingProfileAvatar = ev.target.result;
      if (preview) preview.src = pendingProfileAvatar;
      if (hint) hint.textContent = `Selected: ${file.name}`;
    };
    reader.readAsDataURL(file);
  });
}

window.openProfileModal = function () {
  const user = Storage.getUser();
  if (!user) return;

  pendingProfileAvatar = null;
  document.getElementById("profile-name-input").value = user.name || "";
  document.getElementById("profile-handle-input").value = user.handle || "";
  document.getElementById("profile-bio-input").value = user.bio || "";
  const preview = document.getElementById("profile-modal-avatar-preview");
  if (preview) preview.src = user.avatar || "assets/kanak.jpg";

  const modal = document.getElementById("profile-modal");
  if (modal) modal.classList.add("active");
};

window.closeProfileModal = function () {
  const modal = document.getElementById("profile-modal");
  if (modal) modal.classList.remove("active");
};

window.handleProfileSave = async function (e) {
  e.preventDefault();
  const user = Storage.getUser();
  if (!user) return;

  const name = document.getElementById("profile-name-input").value.trim();
  const handle = document.getElementById("profile-handle-input").value.trim();
  const bio = document.getElementById("profile-bio-input").value.trim();
  const saveBtn = document.getElementById("btn-save-profile");

  if (name.length < 2) {
    showToast("Full Name must be at least 2 characters.", "error");
    return;
  }

  const payload = {
    name,
    handle: handle.startsWith("@") ? handle : `@${handle}`,
    bio: bio || "Author on DevScribe."
  };
  if (pendingProfileAvatar) {
    payload.avatar = pendingProfileAvatar;
  }

  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";
  }

  try {
    if (Api.getToken()) {
      const res = await Api.updateProfile(payload);
      if (res && res.user) {
        Storage.saveUser(res.user);
        showToast("Profile updated in database!", "success");
      }
    } else {
      throw Object.assign(new Error("Offline"), { isOffline: true });
    }
  } catch (err) {
    if (!err.isOffline) {
      showToast(err.message || "Failed to update profile.", "error");
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Profile";
      }
      return;
    }
    const updatedLocal = { ...user, ...payload };
    Storage.saveUser(updatedLocal);
    showToast("Profile updated locally (Offline Mode).", "info");
  }

  if (saveBtn) {
    saveBtn.disabled = false;
    saveBtn.textContent = "Save Profile";
  }

  closeProfileModal();
  await loadDashboardData(Storage.getUser());
};

// ============================================================================
// Delete Confirmation Dialog Logic (Connected to DELETE /api/posts/:id)
// ============================================================================
window.openDeleteDialog = function (storyId) {
  storyPendingDeleteId = storyId;
  const story = myStories.find((s) => s.id === storyId) || Storage.getStoryById(storyId);
  if (!story) return;

  const modal = document.getElementById("delete-modal");
  const nameEl = document.getElementById("delete-story-name");

  if (nameEl) nameEl.textContent = `"${story.title}"`;
  if (modal) modal.classList.add("active");
};

window.closeDeleteDialog = function () {
  storyPendingDeleteId = null;
  const modal = document.getElementById("delete-modal");
  if (modal) modal.classList.remove("active");
};

window.confirmDeleteStory = async function () {
  if (!storyPendingDeleteId) return;

  try {
    await Api.deletePost(storyPendingDeleteId);
    showToast("Story deleted from database.", "info");
  } catch (err) {
    if (!err.isOffline) {
      showToast(err.message || "Permission denied while deleting story.", "error");
      closeDeleteDialog();
      return;
    }
    console.warn("API offline, removing locally:", err.message);
    showToast("Story deleted locally (Offline Mode).", "info");
  }

  myStories = myStories.filter((s) => s.id !== storyPendingDeleteId);
  Storage.deleteStory(storyPendingDeleteId);
  closeDeleteDialog();
  renderDashboard();
};
