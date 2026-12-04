/**
 * DevScribe by Kanak - Individual Blog Details Page Logic (blog.js)
 * Fetches individual blog details live from MongoDB / Express REST API (GET /api/posts/:id),
 * increments view count, handles live reactions, discussion comments, and related stories.
 */

let currentStory = null;

document.addEventListener("DOMContentLoaded", async () => {
  const storyId = extractStoryIdentifier();

  if (!storyId) {
    renderNotFound("No article ID was specified in the URL.");
    return;
  }

  await loadBlogDetails(storyId);
});

function extractStoryIdentifier() {
  const params = new URLSearchParams(window.location.search);
  const queryId = params.get("id") || params.get("story") || params.get("slug");
  if (queryId) return queryId;

  // Support clean paths like /blog/story-1 or /blogs/story-1
  const segments = window.location.pathname.split("/").filter(Boolean);
  const last = segments[segments.length - 1];
  if (last && last !== "blog.html") {
    return decodeURIComponent(last);
  }
  return null;
}

async function loadBlogDetails(storyId) {
  const sourcePill = document.getElementById("detail-source-pill");
  let story = null;
  let loadedFromApi = false;

  try {
    story = await Api.getPostById(storyId);
    if (story) {
      loadedFromApi = true;
      Storage.saveStory(story); // Refresh local cache with latest DB state
    }
  } catch (err) {
    console.warn("Could not reach Express/Database API, checking local cache:", err.message);
  }

  if (!story) {
    story = Storage.getStoryById(storyId);
    if (story) {
      story.views = (story.views || 0) + 1;
      Storage.saveStory(story);
    }
  }

  if (sourcePill) {
    if (loadedFromApi) {
      const providerLabel = API_CONFIG.databaseProvider === "mongodb" ? "MongoDB" : "Express DB";
      sourcePill.textContent = `Loaded from ${providerLabel}`;
    } else if (story) {
      sourcePill.textContent = "Offline Cached View";
    } else {
      sourcePill.textContent = "Not Found";
    }
  }

  if (!story) {
    renderNotFound("We couldn't find that article in the database.");
    return;
  }

  currentStory = story;
  document.title = `${story.title} • DevScribe by Kanak`;
  renderBlogDetail(story);
  await loadRelatedStories(story.id);
}

function renderBlogDetail(story) {
  const root = document.getElementById("blog-detail-root");
  if (!root) return;

  const currentUser = Storage.getUser();
  const isOwner =
    currentUser &&
    ((story.author && story.author.id && currentUser.id === story.author.id) ||
      currentUser.role === "Lead Author");

  const rx = story.reactions || { fire: 0, insight: 0, shipped: 0, relatable: 0 };
  const comments = story.comments || [];
  const tags = Array.isArray(story.tags) ? story.tags : [];
  const parsedBody = formatCustomMarkdown(story.content || story.excerpt || "");
  const authorName = escapeHtml(story.author?.name || "Kanak");
  const authorHandle = escapeHtml(story.author?.handle || "@kanak_codes");
  const authorRole = escapeHtml(story.author?.role || "Author");
  const authorAvatar = story.author?.avatar || "assets/kanak.jpg";

  const statusBadge =
    story.status === "draft"
      ? `<span class="badge badge-amber">Draft Preview</span>`
      : `<span class="badge badge-emerald">${escapeHtml(story.category || "Architecture")}</span>`;

  root.innerHTML = `
    <article class="blog-article-wrapper">
      <header>
        <div class="blog-header-badges">
          ${statusBadge}
          <span class="blog-stat-chip">${escapeHtml(story.readTime || "4 min read")}</span>
        </div>

        <h1 class="blog-detail-title">${escapeHtml(story.title)}</h1>
        ${story.excerpt ? `<p class="blog-detail-excerpt">${escapeHtml(story.excerpt)}</p>` : ""}

        <div class="blog-author-meta-bar">
          <div class="blog-author-profile">
            <img
              src="${escapeHtml(authorAvatar)}"
              alt="${authorName}"
              class="blog-author-avatar"
              onerror="this.src='assets/kanak.jpg'; this.onerror=null;"
            />
            <div>
              <div class="blog-author-name">${authorName}</div>
              <div class="blog-author-sub">${authorHandle} &bull; ${authorRole}</div>
            </div>
          </div>

          <div class="blog-stats-pills">
            <span class="blog-stat-chip">📅 ${formatDate(story.createdAt)}</span>
            <span class="blog-stat-chip">👁️ ${(story.views || 1).toLocaleString()} Reads</span>
          </div>
        </div>
      </header>

      <div class="blog-cover-banner">
        <img
          src="${escapeHtml(story.coverImage || "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1100&q=80")}"
          alt="${escapeHtml(story.title)}"
        />
      </div>

      <div class="blog-actions-bar">
        <div class="blog-actions-left">
          <button id="listen-story-btn" class="audio-player-pill" onclick="handleStoryAudioById('${escapeHtml(story.id)}')">
            <span class="audio-play-icon">&#9654;</span>
            <span class="audio-text">Listen to Story</span>
          </button>
          <span style="font-size: 0.8rem; color: var(--text-muted);">Native Browser Audio</span>
        </div>

        <div class="blog-actions-right">
          ${
            isOwner
              ? `<a href="create-blog.html?id=${encodeURIComponent(story.id)}" class="btn btn-secondary btn-sm">✏️ Edit Story</a>
                 <button type="button" class="btn btn-secondary btn-sm" style="color: var(--color-danger); border-color: rgba(239,68,68,0.35);" onclick="openBlogDeleteModal()">🗑️ Delete</button>`
              : ""
          }
          <button type="button" class="btn btn-secondary btn-sm" onclick="copyCurrentArticleLink()">
            🔗 Share Link
          </button>
        </div>
      </div>

      <div class="blog-article-body">
        ${parsedBody}
      </div>

      ${
        tags.length > 0
          ? `<div class="blog-tags-section" aria-label="Article Tags">
              ${tags
                .map(
                  (tag) =>
                    `<a href="index.html?search=${encodeURIComponent(tag)}" class="blog-tag-pill">#${escapeHtml(tag)}</a>`
                )
                .join("")}
            </div>`
          : ""
      }

      <div class="blog-reactions-box">
        <h4>Did this engineering breakdown help you?</h4>
        <div class="blog-reactions-buttons">
          <button type="button" class="detail-reaction-btn" onclick="handleDetailReaction('fire', this)">
            <span>🔥</span> <span>Fire</span> <span id="detail-rx-fire">${rx.fire || 0}</span>
          </button>
          <button type="button" class="detail-reaction-btn" onclick="handleDetailReaction('insight', this)">
            <span>💡</span> <span>Insightful</span> <span id="detail-rx-insight">${rx.insight || 0}</span>
          </button>
          <button type="button" class="detail-reaction-btn" onclick="handleDetailReaction('shipped', this)">
            <span>🚀</span> <span>Shipped</span> <span id="detail-rx-shipped">${rx.shipped || 0}</span>
          </button>
          <button type="button" class="detail-reaction-btn" onclick="handleDetailReaction('relatable', this)">
            <span>☕</span> <span>Relatable</span> <span id="detail-rx-relatable">${rx.relatable || 0}</span>
          </button>
        </div>
      </div>

      <section class="blog-comments-section" aria-label="Discussion Notes">
        <h3 id="detail-comments-heading">Discussion Notes (${comments.length})</h3>

        <form onsubmit="handleDetailCommentSubmit(event)" class="comment-form-card">
          <div class="form-group" style="margin-bottom: 0.75rem;">
            <input
              type="text"
              id="detail-comment-author"
              class="form-control"
              placeholder="Your name (e.g. Fellow Engineer)"
              value="${currentUser ? escapeHtml(currentUser.name) : ""}"
              required
            />
          </div>
          <div class="form-group" style="margin-bottom: 0.85rem;">
            <textarea
              id="detail-comment-body"
              class="form-control"
              rows="3"
              placeholder="Share technical feedback, questions, or implementation notes..."
              required
            ></textarea>
          </div>
          <div style="text-align: right;">
            <button type="submit" class="btn btn-primary btn-sm">Post Discussion Note</button>
          </div>
        </form>

        <div id="detail-comments-list" class="comments-list">
          ${renderDetailComments(comments)}
        </div>
      </section>
    </article>
  `;
}

function renderDetailComments(comments) {
  if (!comments || comments.length === 0) {
    return `<p style="text-align: center; color: var(--text-muted); font-size: 0.9rem; padding: 1.25rem;">No discussion notes yet. Be the first to share your thoughts!</p>`;
  }

  return comments
    .map(
      (c) => `
      <div class="comment-item-card">
        <div class="comment-item-header">
          <span class="comment-item-author">${escapeHtml(c.author)}</span>
          <span class="comment-item-date">${formatDate(c.date)}</span>
        </div>
        <p class="comment-item-text">${escapeHtml(c.text)}</p>
      </div>
    `
    )
    .join("");
}

async function handleDetailReaction(key, btnEl) {
  if (!currentStory) return;
  if (!currentStory.reactions) {
    currentStory.reactions = { fire: 0, insight: 0, shipped: 0, relatable: 0 };
  }

  currentStory.reactions[key] = (currentStory.reactions[key] || 0) + 1;
  Storage.saveStory(currentStory);

  const countSpan = document.getElementById(`detail-rx-${key}`);
  if (countSpan) {
    countSpan.textContent = currentStory.reactions[key];
  }
  if (btnEl) {
    btnEl.classList.add("reacted");
  }

  const icons = { fire: "🔥", insight: "💡", shipped: "🚀", relatable: "☕" };
  showToast(`Reaction saved: ${icons[key]}`, "success", 1600);

  try {
    const res = await Api.reactToPost(currentStory.id, key);
    if (res && res.reactions) {
      currentStory.reactions = res.reactions;
      Storage.saveStory(currentStory);
      if (countSpan) countSpan.textContent = res.reactions[key];
    }
  } catch (err) {
    console.warn("Reaction saved locally:", err.message);
  }
}

async function handleDetailCommentSubmit(e) {
  e.preventDefault();
  if (!currentStory) return;

  const authorInput = document.getElementById("detail-comment-author");
  const bodyInput = document.getElementById("detail-comment-body");
  const author = authorInput.value.trim();
  const text = bodyInput.value.trim();
  if (!author || !text) return;

  try {
    const res = await Api.addComment(currentStory.id, author, text);
    if (res && res.comments) {
      currentStory.comments = res.comments;
      Storage.saveStory(currentStory);
      showToast("Discussion note saved to database!", "success");
    }
  } catch (err) {
    if (!currentStory.comments) currentStory.comments = [];
    currentStory.comments.push({
      id: "c-" + Date.now(),
      author,
      text,
      date: new Date().toISOString()
    });
    Storage.saveStory(currentStory);
    showToast("Discussion note saved locally.", "info");
  }

  bodyInput.value = "";
  document.getElementById("detail-comments-list").innerHTML = renderDetailComments(currentStory.comments);
  document.getElementById("detail-comments-heading").textContent = `Discussion Notes (${currentStory.comments.length})`;
}

async function loadRelatedStories(excludeId) {
  const section = document.getElementById("related-stories-section");
  const grid = document.getElementById("related-stories-grid");
  if (!section || !grid) return;

  let allPosts = [];
  try {
    allPosts = await Api.getPosts({ status: "published" });
  } catch (err) {
    allPosts = Storage.getStories().filter((s) => s.status === "published");
  }

  const related = allPosts.filter((p) => p.id !== excludeId && p.status === "published").slice(0, 3);
  if (related.length === 0) return;

  grid.innerHTML = related
    .map(
      (story) => `
      <a href="blog.html?id=${encodeURIComponent(story.id)}" class="related-card">
        <span class="badge badge-emerald" style="align-self: flex-start;">${escapeHtml(story.category || "Article")}</span>
        <h4>${escapeHtml(story.title)}</h4>
        <p>${escapeHtml(story.excerpt || "")}</p>
        <span style="font-size: 0.78rem; color: var(--accent-primary); font-weight: 700;">
          Read Article &rarr;
        </span>
      </a>
    `
    )
    .join("");

  section.style.display = "block";
}

function renderNotFound(message) {
  const root = document.getElementById("blog-detail-root");
  if (!root) return;
  root.innerHTML = `
    <div class="blog-not-found">
      <h2>Article Not Found</h2>
      <p>${escapeHtml(message)}</p>
      <a href="index.html" class="btn btn-primary">Return to All Stories</a>
    </div>
  `;
}

function copyCurrentArticleLink() {
  const url = window.location.href;
  navigator.clipboard
    .writeText(url)
    .then(() => showToast("Article link copied to clipboard!", "success"))
    .catch(() => showToast("Share URL: " + url, "info"));
}

function openBlogDeleteModal() {
  if (!currentStory) return;
  const modal = document.getElementById("blog-delete-modal");
  const titleEl = document.getElementById("blog-delete-title");
  if (titleEl) titleEl.textContent = `"${currentStory.title}"`;
  if (modal) modal.classList.add("active");
}

function closeBlogDeleteModal() {
  const modal = document.getElementById("blog-delete-modal");
  if (modal) modal.classList.remove("active");
}

async function confirmBlogDelete() {
  if (!currentStory) return;
  const btn = document.getElementById("confirm-blog-delete-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Deleting...";
  }

  try {
    await Api.deletePost(currentStory.id);
    showToast("Article deleted from database!", "info");
  } catch (err) {
    if (!err.isOffline) {
      showToast(err.message || "Permission denied while deleting story.", "error");
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Delete Forever";
      }
      closeBlogDeleteModal();
      return;
    }
    showToast("Article deleted locally (Offline Mode).", "info");
  }

  Storage.deleteStory(currentStory.id);
  closeBlogDeleteModal();
  setTimeout(() => {
    window.location.href = "index.html";
  }, 650);
}

window.handleDetailReaction = handleDetailReaction;
window.handleDetailCommentSubmit = handleDetailCommentSubmit;
window.copyCurrentArticleLink = copyCurrentArticleLink;
window.openBlogDeleteModal = openBlogDeleteModal;
window.closeBlogDeleteModal = closeBlogDeleteModal;
window.confirmBlogDelete = confirmBlogDelete;
