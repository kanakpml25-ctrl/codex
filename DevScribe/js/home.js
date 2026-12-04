/**
 * DevScribe by Kanak - Home Page Logic (home.js)
 * Connected to Node.js / Express.js REST API for fetching stories, reactions, and comments.
 */

let activeCategory = "All";
let searchFilter = "";
let activeSort = "newest";
let currentOpenStoryId = null;
let searchDebounceTimer = null;

document.addEventListener("DOMContentLoaded", async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const directStory = urlParams.get("story");
  if (directStory) {
    window.location.replace(`blog.html?id=${encodeURIComponent(directStory)}`);
    return;
  }

  const initialSearch = urlParams.get("search");
  if (initialSearch) {
    searchFilter = initialSearch;
    const searchBox = document.getElementById("search-input");
    if (searchBox) searchBox.value = initialSearch;
    const clearBtn = document.getElementById("clear-search-btn");
    if (clearBtn) clearBtn.style.display = "inline-flex";
  }

  const initialCategory = urlParams.get("category");
  if (initialCategory) {
    activeCategory = initialCategory;
    document.querySelectorAll(".filter-chip-btn").forEach((c) => {
      c.classList.toggle("active", c.getAttribute("data-category").toLowerCase() === activeCategory.toLowerCase());
    });
  }

  setupFilterChips();
  setupLiveSearch();
  setupSortSelector();
  setupModalBackdrop();
  await loadAndRenderFeed();
});

async function loadAndRenderFeed() {
  const grid = document.getElementById("stories-grid");
  const statusEl = document.getElementById("feed-db-status");

  if (grid) {
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 1rem; color: var(--text-muted);">
        Retrieving published articles from database...
      </div>
    `;
  }

  let loadedFromApi = false;
  let fetchedPosts = [];
  try {
    // Retrieve blogs directly from Express + MongoDB REST API with query params
    const queryParams = { status: "published", sort: activeSort };
    if (activeCategory && activeCategory !== "All") {
      queryParams.category = activeCategory;
    }
    if (searchFilter.trim()) {
      queryParams.search = searchFilter.trim();
    }

    const apiPosts = await Api.getPosts(queryParams);
    if (Array.isArray(apiPosts)) {
      fetchedPosts = apiPosts;
      loadedFromApi = true;
      // Keep full cache refreshed when viewing unfiltered feed
      if (activeCategory === "All" && !searchFilter.trim()) {
        const allApi = await Api.getPosts().catch(() => apiPosts);
        if (Array.isArray(allApi) && allApi.length > 0) {
          Storage.saveStories(allApi);
        }
      }
    }
  } catch (err) {
    console.warn("Using offline cached stories:", err.message);
  }

  if (!loadedFromApi) {
    fetchedPosts = filterStoriesLocally(Storage.getStories());
  }

  // Spotlight uses top published story from cache or fetched list
  const allCachedPublished = Storage.getStories().filter((s) => s.status === "published");
  renderHeroSpotlight(allCachedPublished[0] || fetchedPosts[0]);

  if (statusEl) {
    const dbLabel = API_CONFIG.databaseProvider === "mongodb" ? "MongoDB" : "Express DB";
    if (loadedFromApi) {
      statusEl.innerHTML = `Curated by Kanak &bull; <span style="color: var(--accent-primary);">${fetchedPosts.length} Stories from ${dbLabel}</span>`;
    } else {
      statusEl.textContent = `Curated by Kanak • ${fetchedPosts.length} Stories (Offline Cache)`;
    }
  }

  renderActiveFilterBanner(fetchedPosts.length);
  renderCardsGrid(fetchedPosts);
}

function filterStoriesLocally(allStories) {
  let filtered = allStories.filter((s) => s.status === "published");

  if (activeCategory !== "All") {
    filtered = filtered.filter(
      (s) => (s.category || "").toLowerCase() === activeCategory.toLowerCase()
    );
  }

  if (searchFilter.trim() !== "") {
    const q = searchFilter.trim().toLowerCase();
    filtered = filtered.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        (s.excerpt && s.excerpt.toLowerCase().includes(q)) ||
        (s.content && s.content.toLowerCase().includes(q)) ||
        (s.tags && s.tags.some((t) => t.toLowerCase().includes(q))) ||
        (s.author && s.author.name && s.author.name.toLowerCase().includes(q))
    );
  }

  if (activeSort === "views") {
    filtered.sort((a, b) => (b.views || 0) - (a.views || 0));
  } else if (activeSort === "reactions") {
    const sumRx = (p) => {
      const rx = p.reactions || {};
      return (rx.fire || 0) + (rx.insight || 0) + (rx.shipped || 0) + (rx.relatable || 0);
    };
    filtered.sort((a, b) => sumRx(b) - sumRx(a));
  } else if (activeSort === "oldest") {
    filtered.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
  } else {
    filtered.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }

  return filtered;
}

function renderActiveFilterBanner(count) {
  const bar = document.getElementById("active-filter-bar");
  if (!bar) return;

  const hasFilter = activeCategory !== "All" || searchFilter.trim() !== "";
  if (!hasFilter) {
    bar.style.display = "none";
    return;
  }

  const parts = [];
  if (activeCategory !== "All") {
    parts.push(`Category: <strong>${escapeHtml(activeCategory)}</strong>`);
  }
  if (searchFilter.trim() !== "") {
    parts.push(`Search: <strong>"${escapeHtml(searchFilter.trim())}"</strong>`);
  }

  bar.style.display = "flex";
  bar.innerHTML = `
    <span>Found <strong>${count}</strong> article${count === 1 ? "" : "s"} (${parts.join(" &bull; ")})</span>
    <button type="button" class="btn btn-secondary btn-sm" onclick="resetFilters()">Clear All Filters</button>
  `;
}

function renderHomeFeed() {
  const filtered = filterStoriesLocally(Storage.getStories());
  const allPublished = Storage.getStories().filter((s) => s.status === "published");
  renderHeroSpotlight(allPublished[0] || filtered[0]);
  renderActiveFilterBanner(filtered.length);
  renderCardsGrid(filtered);
}

function renderHeroSpotlight(topStory) {
  const container = document.getElementById("hero-spotlight-container");
  if (!container || !topStory) return;

  const currentUser = Storage.getUser();

  if (currentUser) {
    // --- LOGGED-IN AUTHOR VIEW ---
    container.innerHTML = `
      <div class="hero-spotlight">
        <div class="hero-grid">
          <div class="hero-content-col">
            <span class="hero-author-badge">
              <span style="font-size: 0.9rem;">⚡</span> Welcome Back &bull; Active Author
            </span>
            <h1 class="hero-headline">
              Ready to write, <span>${currentUser.name}</span>?
            </h1>
            <p class="hero-description">
              You are signed in to your DevScribe author account. Publish technical deep-dives, track reader reactions, and inspect system architecture discussions.
            </p>

            <div class="hero-stats-row">
              <div class="hero-stat-item">
                <h3>REST API</h3>
                <p>Express Connected</p>
              </div>
              <div class="hero-stat-item">
                <h3>Verified</h3>
                <p>Active Profile</p>
              </div>
              <div class="hero-stat-item">
                <h3>Studio</h3>
                <p>Markdown Ready</p>
              </div>
            </div>

            <div style="display: flex; gap: 1rem; align-items: center; flex-wrap: wrap;">
              <a href="create-blog.html" class="btn btn-primary btn-lg">
                <span>+ Write New Story</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
              </a>
              <a href="dashboard.html" class="btn btn-secondary btn-lg">My Dashboard</a>
            </div>
          </div>

          <div class="hero-profile-col">
            <div class="hero-profile-card">
              <div class="hero-avatar-frame">
                <img src="${currentUser.avatar || 'assets/kanak.jpg'}" alt="${currentUser.name}" class="hero-photo-img" onerror="this.src='assets/kanak.jpg'; this.onerror=null;" />
              </div>
              <h3>${currentUser.name}</h3>
              <p>${currentUser.handle || '@author'} &bull; Author</p>
              <p style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 1.25rem;">
                ${currentUser.bio || "Writer and developer documenting software architecture."}
              </p>
              <div class="hero-social-links">
                <a href="dashboard.html" class="social-pill-link">Dashboard</a>
                <a href="create-blog.html" class="social-pill-link">+ Write</a>
                <a href="#" onclick="logoutUser(); return false;" class="social-pill-link" style="color: var(--color-danger);">Sign Out</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  } else {
    // --- GUEST VIEW (Not logged in) ---
    container.innerHTML = `
      <div class="hero-spotlight">
        <div class="hero-grid">
          <div class="hero-content-col">
            <span class="hero-author-badge">
              <span style="font-size: 0.9rem;">⚡</span> DevScribe &bull; Engineering Publication
            </span>
            <h1 class="hero-headline">
              Engineering <span>Resilient Systems</span> &amp; Modern Architecture.
            </h1>
            <p class="hero-description">
              An open technical publication featuring deep-dives on zero-dependency JavaScript, scalable distributed systems, and modern CSS architecture.
            </p>

            <div class="hero-stats-row">
              <div class="hero-stat-item">
                <h3>14.5K</h3>
                <p>Monthly Readers</p>
              </div>
              <div class="hero-stat-item">
                <h3>REST API</h3>
                <p>Express Backend</p>
              </div>
              <div class="hero-stat-item">
                <h3>Open Source</h3>
                <p>Architecture</p>
              </div>
            </div>

            <div style="display: flex; gap: 1rem; align-items: center; flex-wrap: wrap;">
              <a href="register.html" class="btn btn-primary btn-lg">
                <span>Create Account &rarr;</span>
              </a>
              <a href="login.html" class="btn btn-secondary btn-lg">Sign In to Dashboard</a>
            </div>
          </div>

          <div class="hero-profile-col">
            <div class="hero-profile-card">
              <span class="badge badge-emerald" style="margin-bottom: 0.75rem; align-self: flex-start;">Featured Story</span>
              <h3 style="font-size: 1.2rem; line-height: 1.35; margin-bottom: 0.5rem; text-align: left;">
                ${topStory.title}
              </h3>
              <p style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 1rem; text-align: left; line-height: 1.5;">
                ${topStory.excerpt}
              </p>
              <div style="display: flex; align-items: center; justify-content: space-between; border-top: 1px solid var(--border-color); padding-top: 0.85rem; width: 100%;">
                <div style="display: flex; align-items: center; gap: 0.5rem;">
                  <img src="${topStory.author ? topStory.author.avatar : 'assets/kanak.jpg'}" alt="${topStory.author ? topStory.author.name : 'Author'}" style="width: 28px; height: 28px; border-radius: 50%; object-fit: cover;" onerror="this.src='assets/kanak.jpg'; this.onerror=null;" />
                  <div style="text-align: left;">
                    <div style="font-size: 0.82rem; font-weight: 700; color: var(--text-main);">${topStory.author ? topStory.author.name : 'Author'}</div>
                    <div style="font-size: 0.7rem; color: var(--text-muted);">${topStory.readTime || '4 min read'}</div>
                  </div>
                </div>
                <a href="blog.html?id=${encodeURIComponent(topStory.id)}" class="btn btn-primary btn-sm">Read &rarr;</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }
}

function renderCardsGrid(stories) {
  const grid = document.getElementById("stories-grid");
  if (!grid) return;

  if (stories.length === 0) {
    grid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 4rem 1rem; background: var(--bg-secondary); border-radius: var(--radius-lg); border: 1px dashed var(--border-color);">
        <h3 style="font-size: 1.25rem; margin-bottom: 0.5rem; color: var(--text-main);">No technical articles found</h3>
        <p style="color: var(--text-secondary); margin-bottom: 1.5rem; font-size: 0.9rem;">Try adjusting your query or category filter.</p>
        <button class="btn btn-secondary btn-sm" onclick="resetFilters()">Reset All Filters</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = stories
    .map((story) => {
      const rx = story.reactions || { fire: 12, insight: 8, shipped: 5, relatable: 3 };
      const detailUrl = `blog.html?id=${encodeURIComponent(story.id)}`;

      return `
        <article class="story-card" id="card-${escapeHtml(story.id)}">
          <a href="${detailUrl}" class="card-cover-container">
            <img src="${escapeHtml(story.coverImage || 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1100&q=80')}" alt="${escapeHtml(story.title)}" class="card-cover-img" loading="lazy" />
            <span class="card-category-tag">${escapeHtml(story.category || 'Engineering')}</span>
          </a>
          <div class="card-body">
            <div class="card-meta-line">
              <span>${formatDate(story.createdAt)}</span>
              <span>&bull;</span>
              <span>${escapeHtml(story.readTime || '4 min read')}</span>
            </div>
            <h3 class="card-title"><a href="${detailUrl}" style="color: inherit;">${escapeHtml(story.title)}</a></h3>
            <p class="card-excerpt">${escapeHtml(story.excerpt)}</p>

            <!-- Reaction Matrix -->
            <div class="card-reactions-bar">
              <button class="reaction-btn" onclick="handleReaction('${escapeHtml(story.id)}', 'fire', event)" title="Mind-blown / Fire">
                <span>🔥</span> <span id="rx-${escapeHtml(story.id)}-fire">${rx.fire || 0}</span>
              </button>
              <button class="reaction-btn" onclick="handleReaction('${escapeHtml(story.id)}', 'insight', event)" title="Insightful">
                <span>💡</span> <span id="rx-${escapeHtml(story.id)}-insight">${rx.insight || 0}</span>
              </button>
              <button class="reaction-btn" onclick="handleReaction('${escapeHtml(story.id)}', 'shipped', event)" title="Shipped / Inspiring">
                <span>🚀</span> <span id="rx-${escapeHtml(story.id)}-shipped">${rx.shipped || 0}</span>
              </button>
              <button class="reaction-btn" onclick="handleReaction('${escapeHtml(story.id)}', 'relatable', event)" title="Relatable">
                <span>☕</span> <span id="rx-${escapeHtml(story.id)}-relatable">${rx.relatable || 0}</span>
              </button>
            </div>

            <div class="card-footer-author">
              <div class="author-chip">
                <img src="${escapeHtml(story.author?.avatar || 'assets/kanak.jpg')}" alt="${escapeHtml(story.author?.name || 'Kanak')}" class="author-avatar-small" onerror="this.src='assets/kanak.jpg'; this.onerror=null;" />
                <span class="author-name-text">${escapeHtml(story.author?.name || 'Kanak')}</span>
              </div>
              <a href="${detailUrl}" class="btn btn-secondary btn-sm">
                Read Story &rarr;
              </a>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

async function handleReaction(storyId, key, e) {
  if (e) e.stopPropagation();
  const story = Storage.getStoryById(storyId);
  if (!story) return;

  if (!story.reactions) {
    story.reactions = { fire: 0, insight: 0, shipped: 0, relatable: 0 };
  }

  story.reactions[key] = (story.reactions[key] || 0) + 1;
  Storage.saveStory(story);

  const span = document.getElementById(`rx-${storyId}-${key}`);
  if (span) {
    span.textContent = story.reactions[key];
    span.parentElement.classList.add("reacted");
  }

  const icons = { fire: "🔥", insight: "💡", shipped: "🚀", relatable: "☕" };
  showToast(`Reaction noted: ${icons[key]}`, "success", 1500);

  // Sync to Express API
  try {
    await Api.reactToPost(storyId, key);
  } catch (err) {
    // Log silently
  }
}

function setupFilterChips() {
  document.querySelectorAll(".filter-chip-btn").forEach((chip) => {
    chip.addEventListener("click", async () => {
      document.querySelectorAll(".filter-chip-btn").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      activeCategory = chip.getAttribute("data-category");
      await loadAndRenderFeed();
    });
  });
}

function setupLiveSearch() {
  const input = document.getElementById("search-input");
  const clearBtn = document.getElementById("clear-search-btn");
  if (!input) return;

  input.addEventListener("input", (e) => {
    searchFilter = e.target.value;
    if (clearBtn) {
      clearBtn.style.display = searchFilter.trim() ? "inline-flex" : "none";
    }
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      loadAndRenderFeed();
    }, 260);
  });

  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      input.value = "";
      searchFilter = "";
      clearBtn.style.display = "none";
      loadAndRenderFeed();
    });
  }
}

function setupSortSelector() {
  const select = document.getElementById("sort-select");
  if (!select) return;
  select.addEventListener("change", () => {
    activeSort = select.value;
    loadAndRenderFeed();
  });
}

function resetFilters() {
  activeCategory = "All";
  searchFilter = "";
  activeSort = "newest";
  const input = document.getElementById("search-input");
  const clearBtn = document.getElementById("clear-search-btn");
  const sortSelect = document.getElementById("sort-select");
  if (input) input.value = "";
  if (clearBtn) clearBtn.style.display = "none";
  if (sortSelect) sortSelect.value = "newest";
  document.querySelectorAll(".filter-chip-btn").forEach((c) => {
    if (c.getAttribute("data-category") === "All") c.classList.add("active");
    else c.classList.remove("active");
  });
  loadAndRenderFeed();
}

function openStoryReader(storyId) {
  const story = Storage.getStoryById(storyId);
  if (!story) return;

  currentOpenStoryId = storyId;
  story.views = (story.views || 0) + 1;
  Storage.saveStory(story);

  const modal = document.getElementById("reader-modal");
  const modalBody = document.getElementById("reader-modal-body");
  if (!modal || !modalBody) return;

  const parsedContent = formatCustomMarkdown(story.content || story.excerpt);

  modalBody.innerHTML = `
    <article>
      <div class="reader-header-area">
        <span class="badge badge-emerald" style="margin-bottom: 0.75rem;">${story.category || 'Architecture'}</span>
        <h1 class="reader-title-large">${story.title}</h1>
        <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 1rem;">
          <div class="author-chip">
            <img src="${story.author?.avatar || 'assets/kanak.jpg'}" alt="${escapeHtml(story.author?.name || 'Kanak')}" class="author-avatar-small" onerror="this.src='assets/kanak.jpg'; this.onerror=null;" />
            <div>
              <div class="author-name-text">${escapeHtml(story.author?.name || 'Kanak')}</div>
              <div style="font-size: 0.78rem; color: var(--text-muted);">${formatDate(story.createdAt)} &bull; ${story.readTime || '4 min read'}</div>
            </div>
          </div>
          <div style="font-size: 0.82rem; color: var(--accent-primary); font-weight: 700;">
            ${(story.views || 1).toLocaleString()} Reads
          </div>
        </div>
      </div>

      <div class="reader-audio-bar">
        <div style="display: flex; align-items: center; gap: 0.75rem;">
          <button id="listen-audio-btn" class="audio-player-pill" onclick="handleStoryAudioById('${story.id}')">
            <span class="audio-play-icon">▶</span>
            <span class="audio-text">Listen to Story</span>
          </button>
          <span style="font-size: 0.8rem; color: var(--text-muted);">Native Browser Audio</span>
        </div>
        <div>
          <button class="btn btn-secondary btn-sm" onclick="copyShareableLink('${story.id}')">
            Share Story
          </button>
        </div>
      </div>

      <div class="article-content-body">
        ${parsedContent}
      </div>

      <section style="border-top: 1px solid var(--border-color); padding-top: 2rem;">
        <h3 style="font-size: 1.25rem; font-weight: 800; color: var(--text-main); margin-bottom: 1.25rem;">
          Discussion Notes (${(story.comments || []).length})
        </h3>

        <form onsubmit="handleCommentSubmit(event)" style="background: var(--bg-surface); padding: 1.25rem; border-radius: var(--radius-md); border: 1px solid var(--border-color); margin-bottom: 2rem;">
          <div class="form-group" style="margin-bottom: 0.65rem;">
            <input type="text" id="comment-author" class="form-control" placeholder="Your name (e.g. Fellow Engineer)" required />
          </div>
          <div class="form-group" style="margin-bottom: 0.75rem;">
            <textarea id="comment-body" class="form-control" rows="3" placeholder="Leave technical feedback or notes for Kanak..." required></textarea>
          </div>
          <div style="text-align: right;">
            <button type="submit" class="btn btn-primary btn-sm">Post Note</button>
          </div>
        </form>

        <div id="comments-container" style="display: flex; flex-direction: column; gap: 1rem;">
          ${renderComments(story.comments || [])}
        </div>
      </section>
    </article>
  `;

  modal.classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeStoryReader() {
  const modal = document.getElementById("reader-modal");
  if (modal) {
    modal.classList.remove("active");
    document.body.style.overflow = "";
    currentOpenStoryId = null;
  }
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
}

function setupModalBackdrop() {
  const modal = document.getElementById("reader-modal");
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeStoryReader();
    });
  }
}

function renderComments(comments) {
  if (comments.length === 0) {
    return `<p style="text-align: center; color: var(--text-muted); font-size: 0.88rem; padding: 1rem;">No discussion notes yet. Start the conversation!</p>`;
  }

  return comments
    .map(
      (c) => `
      <div style="background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 1rem;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 0.35rem;">
          <span style="font-weight: 700; font-size: 0.88rem; color: var(--text-main);">${c.author}</span>
          <span style="font-size: 0.75rem; color: var(--text-muted);">${formatDate(c.date)}</span>
        </div>
        <p style="font-size: 0.9rem; color: var(--text-secondary); line-height: 1.6;">${c.text}</p>
      </div>
    `
    )
    .join("");
}

async function handleCommentSubmit(e) {
  e.preventDefault();
  if (!currentOpenStoryId) return;

  const author = document.getElementById("comment-author").value.trim();
  const text = document.getElementById("comment-body").value.trim();
  if (!author || !text) return;

  const story = Storage.getStoryById(currentOpenStoryId);
  if (!story) return;

  if (!story.comments) story.comments = [];
  const newComment = {
    id: "c-" + Date.now(),
    author: author,
    text: text,
    date: new Date().toISOString()
  };
  story.comments.push(newComment);
  Storage.saveStory(story);

  document.getElementById("comment-body").value = "";
  document.getElementById("comments-container").innerHTML = renderComments(story.comments);
  showToast("Comment published! ✨", "success");

  // Sync to Express API
  try {
    await Api.addComment(currentOpenStoryId, author, text);
  } catch (err) {
    // Handled silently
  }
}

function copyShareableLink(id) {
  const base = window.location.href.substring(0, window.location.href.lastIndexOf("/") + 1);
  const url = `${base}blog.html?id=${encodeURIComponent(id)}`;
  navigator.clipboard.writeText(url).then(() => {
    showToast("Story URL copied to clipboard! 📋", "success");
  }).catch(() => {
    showToast("Link: " + url, "info");
  });
}

// Window exports for inline HTML onclick handlers
window.openStoryReader = openStoryReader;
window.closeStoryReader = closeStoryReader;
window.handleReaction = handleReaction;
window.handleCommentSubmit = handleCommentSubmit;
window.copyShareableLink = copyShareableLink;
window.resetFilters = resetFilters;
