const fs = require('fs');
const os = require('os');
const path = require('path');
const mongoose = require('mongoose');
const User = require('../models/User');
const Post = require('../models/Post');

const BUNDLE_DATA_DIR = path.join(__dirname, '..', 'data');
const TMP_DATA_DIR = path.join(os.tmpdir(), 'devscribe-data');

function resolveWritableDataDir() {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return TMP_DATA_DIR;
  }
  try {
    if (!fs.existsSync(BUNDLE_DATA_DIR)) {
      fs.mkdirSync(BUNDLE_DATA_DIR, { recursive: true });
    }
    fs.accessSync(BUNDLE_DATA_DIR, fs.constants.W_OK);
    return BUNDLE_DATA_DIR;
  } catch (err) {
    return TMP_DATA_DIR;
  }
}

const DATA_DIR = resolveWritableDataDir();
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const POSTS_FILE = path.join(DATA_DIR, 'posts.json');

if (!fs.existsSync(DATA_DIR)) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (err) {
    // Handled by in-memory fallback below
  }
}

// Initial seed data
const SEED_USERS = [
  {
    id: 'user-kanak',
    name: 'Kanak',
    email: 'kanak@devscribe.io',
    passwordHash: '$2a$10$LyOWLTldvhCQYTMzIgsp.uHgyKtX/oR3p0xekw4KAq87GoJAMnBR2', // password123
    handle: '@kanak_codes',
    bio: 'Software Engineer documenting scalable distributed systems, zero-dependency JavaScript internals, and modern CSS architecture.',
    avatar: 'assets/kanak.jpg',
    isVerified: true,
    role: 'Lead Author',
    createdAt: '2026-10-15T10:00:00Z'
  }
];

const SEED_POSTS = [
  {
    id: 'story-1',
    title: 'Behind the Architecture: How I Built a Zero-Dependency State Store with Vanilla JS',
    slug: 'zero-dependency-state-store-vanilla-js',
    category: 'Architecture',
    tags: ['JavaScript', 'Architecture', 'StateManagement', 'CleanCode'],
    excerpt:
      "You don't always need 80MB of node_modules just to handle reactive state. Here is how I structured an immutable, observable store using native JavaScript Proxies and CustomEvents.",
    content: `## The Problem with Heavy Client-Side State

In many enterprise applications, developers reach for heavy external state management libraries before clearly understanding their application's actual data flow. For client-side tools and performance-critical dashboards, the browser's native JavaScript APIs provide everything needed to build a blazing-fast, reactive architecture.

### Crafting the Reactive Proxy Store
By utilizing the ES6 \`Proxy\` object, we can intercept property mutations and broadcast change notifications without dirty polling or virtual DOM overhead:

\`\`\`javascript
class ReactiveStore {
  constructor(initialState) {
    this.events = new EventTarget();
    this.state = new Proxy(initialState, {
      set: (target, prop, value) => {
        target[prop] = value;
        this.events.dispatchEvent(new CustomEvent('statechange', { detail: { prop, value } }));
        return true;
      }
    });
  }

  subscribe(callback) {
    this.events.addEventListener('statechange', (e) => callback(e.detail));
  }
}
\`\`\`

### Practical Advantages in Production
1. **Zero Runtime Overhead**: Executes at native browser speed.
2. **Instant Debugging**: No complex middleware or action creators required.
3. **Seamless Persistence**: Directly bridges to \`window.localStorage\` with zero serialization lag.`,
    coverImage: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1100&q=80',
    author: {
      id: 'user-kanak',
      name: 'Kanak',
      avatar: 'assets/kanak.jpg',
      handle: '@kanak_codes',
      role: 'Lead Engineer & Author'
    },
    status: 'published',
    readTime: '4 min read',
    createdAt: '2026-11-10T14:30:00Z',
    views: 3410,
    reactions: { fire: 89, insight: 54, shipped: 32, relatable: 19 },
    comments: [
      {
        id: 'c1',
        author: 'Devon Reed',
        text: 'Using EventTarget with Proxy is such an elegant design pattern, Kanak! Implementing this in my next micro-tool.',
        date: '2026-11-11T16:00:00Z'
      },
      {
        id: 'c2',
        author: 'Aisha Patel',
        text: 'So refreshing to see clean, thoughtful vanilla JavaScript without framework fatigue.',
        date: '2026-11-12T09:20:00Z'
      }
    ]
  },
  {
    id: 'story-2',
    title: 'Why Distributed Event-Driven Architecture Keeps Failing in Production (And How to Fix It)',
    slug: 'event-driven-architecture-failures-and-fixes',
    category: 'System Design',
    tags: ['SystemDesign', 'Microservices', 'Kafka', 'DevOps'],
    excerpt:
      "Event-driven microservices promise loose coupling, but without idempotent consumers and dead-letter queues, they can spiral into cascading failures. Let's dissect real mitigation patterns.",
    content: `## The Illusion of Complete Decoupling

Event-driven architecture is frequently advertised as the silver bullet for microservices scalability. You fire an event into a message broker like Apache Kafka or RabbitMQ, and your upstream producer never has to worry about downstream health.

However, in real production workloads, hidden tight coupling frequently emerges through schema drift and unbounded retry storms.

### The Idempotent Consumer Pattern
To prevent duplicate execution when messages are redelivered, every consumer must maintain an idempotency key cache:

\`\`\`sql
-- Ensuring atomic deduplication
INSERT INTO processed_events (event_id, consumer_id, processed_at)
VALUES ($1, $2, NOW())
ON CONFLICT (event_id, consumer_id) DO NOTHING;
\`\`\`

### Key Architecture Checklist:
- Always define schemas using Avro or Protobuf with strict backward compatibility rules.
- Pair every message queue with an explicit Dead Letter Queue (DLQ) and exponential backoff retry jitter.`,
    coverImage: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1100&q=80',
    author: {
      id: 'user-kanak',
      name: 'Kanak',
      avatar: 'assets/kanak.jpg',
      handle: '@kanak_codes',
      role: 'Lead Engineer & Author'
    },
    status: 'published',
    readTime: '6 min read',
    createdAt: '2026-11-06T10:15:00Z',
    views: 5120,
    reactions: { fire: 142, insight: 98, shipped: 41, relatable: 27 },
    comments: [
      {
        id: 'c3',
        author: 'Marcus Vance',
        text: 'We suffered a retry storm last quarter. The exponential jitter advice here is spot on.',
        date: '2026-11-08T11:45:00Z'
      }
    ]
  },
  {
    id: 'story-3',
    title: 'Modern CSS Architecture: Houdini, Custom Properties, and Subgrid in 2026',
    slug: 'modern-css-architecture-houdini-custom-properties',
    category: 'Modern CSS',
    tags: ['CSS', 'Frontend', 'WebStandards', 'DesignSystems'],
    excerpt:
      "Exploring the bleeding edge of modern styling: typed CSS variables with @property, subgrid card alignment, and fluid typography formulas.",
    content: `## Beyond Preprocessors

The CSS specification has evolved dramatically. Today, features that previously required Sass, Less, or heavy CSS-in-JS abstractions are natively supported with superior runtime performance.

### Typed CSS Custom Properties with \`@property\`
By declaring variable types and inheritance rules, the browser's render engine can now interpolate custom values smoothly:

\`\`\`css
@property --glow-angle {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}

.animated-card-border {
  background: conic-gradient(from var(--glow-angle), #10b981, #06b6d4, #10b981);
  animation: rotateGlow 4s linear infinite;
}
\`\`\`

### Fluid Typography without Breakpoints
Using \`clamp()\` and viewport units, your font scales continuously between mobile and 4K displays:
\`\`\`css
font-size: clamp(1rem, 0.8rem + 1vw, 1.5rem);
\`\`\``,
    coverImage: 'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=1100&q=80',
    author: {
      id: 'user-kanak',
      name: 'Kanak',
      avatar: 'assets/kanak.jpg',
      handle: '@kanak_codes',
      role: 'Lead Engineer & Author'
    },
    status: 'published',
    readTime: '3 min read',
    createdAt: '2026-11-03T18:00:00Z',
    views: 2890,
    reactions: { fire: 76, insight: 61, shipped: 18, relatable: 34 },
    comments: []
  },
  {
    id: 'story-4',
    title: 'Navigating Edge Cases in JavaScript Async/Await and the Microtask Queue',
    slug: 'edge-cases-async-await-microtasks',
    category: 'Deep Dives',
    tags: ['JavaScript', 'V8', 'Async', 'Performance'],
    excerpt:
      'A deep dive into why Promise chaining order matters, unhandled rejections in loops, and how V8 prioritizes microtasks against requestAnimationFrame.',
    content: `## The Underbelly of the Event Loop

Most developers understand the distinction between the Call Stack, Macro-task Queue (setTimeout, setInterval), and Micro-task Queue (Promise.resolve, queueMicrotask). However, subtle memory leaks and UI stutter often stem from microtask starvation.

When a loop continuously schedules microtasks within microtasks, the browser's render pipeline cannot execute DOM paints or handle user input events until the microtask queue empties completely.`,
    coverImage: 'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?auto=format&fit=crop&w=1100&q=80',
    author: {
      id: 'user-kanak',
      name: 'Kanak',
      avatar: 'assets/kanak.jpg',
      handle: '@kanak_codes',
      role: 'Lead Engineer & Author'
    },
    status: 'published',
    readTime: '5 min read',
    createdAt: '2026-10-28T09:00:00Z',
    views: 1980,
    reactions: { fire: 62, insight: 45, shipped: 12, relatable: 15 },
    comments: []
  },
  {
    id: 'story-5',
    title: 'Draft: High-Throughput Microservices with Go and Protocol Buffers',
    slug: 'draft-microservices-go-protobuf',
    category: 'Architecture',
    tags: ['Golang', 'Microservices', 'Protobuf', 'Backend'],
    excerpt: 'Exploring low-overhead binary RPC protocols over HTTP/2 for latency-sensitive internal services.',
    content: `## Why gRPC Outperforms REST in Internal Clusters

When internal service-to-service communication exceeds 50,000 requests per second, JSON serialization and deserialization consumes substantial CPU cycles. Protocol Buffers serialize data into compact binary payloads with typed contracts.`,
    coverImage: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1100&q=80',
    author: {
      id: 'user-kanak',
      name: 'Kanak',
      avatar: 'assets/kanak.jpg',
      handle: '@kanak_codes',
      role: 'Lead Engineer & Author'
    },
    status: 'draft',
    readTime: '2 min read',
    createdAt: '2026-11-11T20:00:00Z',
    views: 45,
    reactions: { fire: 0, insight: 0, shipped: 0, relatable: 0 },
    comments: []
  }
];

// Ensure local fallback JSON files exist (seeding from bundle or defaults)
function initJsonFiles() {
  try {
    if (!fs.existsSync(USERS_FILE)) {
      const bundleUsers = path.join(BUNDLE_DATA_DIR, 'users.json');
      const initialUsers = fs.existsSync(bundleUsers)
        ? fs.readFileSync(bundleUsers, 'utf-8')
        : JSON.stringify(SEED_USERS, null, 2);
      fs.writeFileSync(USERS_FILE, initialUsers, 'utf-8');
    }
    if (!fs.existsSync(POSTS_FILE)) {
      const bundlePosts = path.join(BUNDLE_DATA_DIR, 'posts.json');
      const initialPosts = fs.existsSync(bundlePosts)
        ? fs.readFileSync(bundlePosts, 'utf-8')
        : JSON.stringify(SEED_POSTS, null, 2);
      fs.writeFileSync(POSTS_FILE, initialPosts, 'utf-8');
    }
  } catch (err) {
    console.warn('[Database] Filesystem init skipped, using in-memory store:', err.message);
  }
}
initJsonFiles();

let memoryUsers = [...SEED_USERS];
let memoryPosts = [...SEED_POSTS];

// Local JSON Helpers (used automatically if MONGODB_URI is not configured or unreachable)
function readJsonUsers() {
  try {
    return JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8')) || memoryUsers;
  } catch (err) {
    return memoryUsers;
  }
}

function writeJsonUsers(users) {
  memoryUsers = users;
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf-8');
  } catch (err) {
    // Kept in memoryUsers when FS is read-only
  }
}

function readJsonPosts() {
  try {
    return JSON.parse(fs.readFileSync(POSTS_FILE, 'utf-8')) || memoryPosts;
  } catch (err) {
    return memoryPosts;
  }
}

function writeJsonPosts(posts) {
  memoryPosts = posts;
  try {
    fs.writeFileSync(POSTS_FILE, JSON.stringify(posts, null, 2), 'utf-8');
  } catch (err) {
    // Kept in memoryPosts when FS is read-only
  }
}

let useMongo = false;
let dbConnectionError = null;

/**
 * Seed MongoDB collections on initial connection if empty
 */
async function seedMongoIfEmpty() {
  const userCount = await User.countDocuments();
  if (userCount === 0) {
    await User.insertMany(SEED_USERS);
    console.log('[MongoDB] Seeded initial author account (kanak@devscribe.io).');
  }

  const postCount = await Post.countDocuments();
  if (postCount === 0) {
    await Post.insertMany(SEED_POSTS);
    console.log(`[MongoDB] Seeded ${SEED_POSTS.length} initial engineering articles.`);
  }
}

/**
 * Initialize Database Connection (MongoDB Primary via Mongoose, Local JSON Fallback)
 */
async function connectDB() {
  const rawUri = (process.env.MONGODB_URI || process.env.MONGO_URI || '').trim();
  const isPlaceholder = !rawUri || rawUri.includes('<username>') || rawUri.includes('your_mongodb');

  if (isPlaceholder) {
    useMongo = false;
    dbConnectionError = 'MONGODB_URI not configured in .env (using local JSON datastore fallback)';
    console.log('⚠️  [Database] MONGODB_URI not set in .env — running on Local JSON Persistence Fallback.');
    console.log('   To connect MongoDB Atlas or local MongoDB, set MONGODB_URI in your .env file.');
    return { provider: 'json-fallback', connected: true };
  }

  try {
    const conn = await mongoose.connect(rawUri, {
      serverSelectionTimeoutMS: 5000
    });
    useMongo = true;
    dbConnectionError = null;
    console.log(`✅ [Database] MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
    await seedMongoIfEmpty();
    return { provider: 'mongodb', connected: true, host: conn.connection.host, name: conn.connection.name };
  } catch (err) {
    useMongo = false;
    dbConnectionError = err.message;
    console.warn(`⚠️  [Database] MongoDB connection failed (${err.message}). Falling back to Local JSON store.`);
    return { provider: 'json-fallback', connected: false, error: err.message };
  }
}

function isMongoReady() {
  return useMongo && mongoose.connection.readyState === 1;
}

const db = {
  connectDB,

  getStatus() {
    if (isMongoReady()) {
      return {
        provider: 'mongodb',
        connected: true,
        database: mongoose.connection.name || 'devscribe',
        host: mongoose.connection.host
      };
    }
    return {
      provider: 'json-fallback',
      connected: true,
      database: 'server/data/*.json',
      note: dbConnectionError || 'Set MONGODB_URI in .env to switch to MongoDB'
    };
  },

  // --- USER OPERATIONS ---
  async findUserByEmail(email, includeSecret = false) {
    const cleanEmail = email.trim().toLowerCase();
    if (isMongoReady()) {
      const query = User.findOne({ email: cleanEmail });
      if (includeSecret) {
        query.select('+passwordHash');
      }
      return await query.lean();
    }
    const users = readJsonUsers();
    const found = users.find((u) => u.email.toLowerCase() === cleanEmail) || null;
    if (!found) return null;
    if (includeSecret) return { ...found };
    const { passwordHash, ...safeUser } = found;
    return safeUser;
  },

  async findUserById(id) {
    if (isMongoReady()) {
      return await User.findOne({ id }).lean();
    }
    const users = readJsonUsers();
    const found = users.find((u) => u.id === id) || null;
    if (!found) return null;
    const { passwordHash, ...safeUser } = found;
    return safeUser;
  },

  async createUser(user) {
    if (isMongoReady()) {
      const doc = await User.create(user);
      const obj = doc.toObject();
      delete obj.passwordHash;
      return obj;
    }
    const users = readJsonUsers();
    users.push(user);
    writeJsonUsers(users);
    const { passwordHash, ...safeUser } = user;
    return safeUser;
  },

  async updateUser(id, updatedFields) {
    if (isMongoReady()) {
      const updatedUser = await User.findOneAndUpdate(
        { id },
        { $set: updatedFields },
        { new: true, runValidators: true }
      ).lean();
      if (!updatedUser) return null;

      // Sync updated profile details onto the author's posts
      const authorSync = {};
      if (updatedFields.name) authorSync['author.name'] = updatedFields.name;
      if (updatedFields.handle) authorSync['author.handle'] = updatedFields.handle;
      if (updatedFields.avatar) authorSync['author.avatar'] = updatedFields.avatar;
      if (Object.keys(authorSync).length > 0) {
        await Post.updateMany({ 'author.id': id }, { $set: authorSync });
      }

      delete updatedUser.passwordHash;
      return updatedUser;
    }

    const users = readJsonUsers();
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    users[idx] = { ...users[idx], ...updatedFields };
    writeJsonUsers(users);

    // Sync updated profile details onto the author's posts in JSON store
    const posts = readJsonPosts();
    let postsChanged = false;
    posts.forEach((p) => {
      if (p.author && p.author.id === id) {
        if (updatedFields.name) p.author.name = updatedFields.name;
        if (updatedFields.handle) p.author.handle = updatedFields.handle;
        if (updatedFields.avatar) p.author.avatar = updatedFields.avatar;
        postsChanged = true;
      }
    });
    if (postsChanged) {
      writeJsonPosts(posts);
    }

    const { passwordHash, ...safeUser } = users[idx];
    return safeUser;
  },

  // --- POST OPERATIONS ---
  async getPosts({ status, category, search, sort, authorId } = {}) {
    const sortBy = (items) => {
      const copy = [...items];
      if (sort === 'views') {
        return copy.sort((a, b) => (b.views || 0) - (a.views || 0));
      }
      if (sort === 'reactions') {
        const sumRx = (p) => {
          const rx = p.reactions || {};
          return (rx.fire || 0) + (rx.insight || 0) + (rx.shipped || 0) + (rx.relatable || 0);
        };
        return copy.sort((a, b) => sumRx(b) - sumRx(a));
      }
      if (sort === 'oldest') {
        return copy.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
      }
      return copy.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    };

    if (isMongoReady()) {
      const filter = {};
      if (authorId) {
        filter['author.id'] = authorId;
      }
      if (status) {
        filter.status = status;
      }
      if (category && category !== 'All') {
        filter.category = new RegExp(`^${category.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
      }
      if (search && search.trim()) {
        const safeRegex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = [
          { title: safeRegex },
          { excerpt: safeRegex },
          { content: safeRegex },
          { tags: safeRegex },
          { 'author.name': safeRegex }
        ];
      }
      const docs = await Post.find(filter).sort({ createdAt: -1 }).lean();
      return sortBy(docs);
    }

    let posts = readJsonPosts();
    if (authorId) {
      posts = posts.filter((p) => p.author && p.author.id === authorId);
    }
    if (status) {
      posts = posts.filter((p) => p.status === status);
    }
    if (category && category !== 'All') {
      posts = posts.filter((p) => p.category.toLowerCase() === category.toLowerCase());
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      posts = posts.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.excerpt && p.excerpt.toLowerCase().includes(q)) ||
          (p.content && p.content.toLowerCase().includes(q)) ||
          (p.tags && p.tags.some((t) => t.toLowerCase().includes(q))) ||
          (p.author && p.author.name.toLowerCase().includes(q))
      );
    }
    return sortBy(posts);
  },

  async findPostById(idOrSlug) {
    if (isMongoReady()) {
      const conditions = [{ id: idOrSlug }, { slug: idOrSlug }];
      if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
        conditions.push({ _id: idOrSlug });
      }
      return await Post.findOne({ $or: conditions }).lean();
    }
    const posts = readJsonPosts();
    return posts.find((p) => p.id === idOrSlug || p.slug === idOrSlug) || null;
  },

  async createPost(post) {
    if (isMongoReady()) {
      const doc = await Post.create(post);
      return doc.toJSON();
    }
    const posts = readJsonPosts();
    posts.unshift(post);
    writeJsonPosts(posts);
    return post;
  },

  async updatePost(id, updatedFields) {
    if (isMongoReady()) {
      return await Post.findOneAndUpdate(
        { id },
        { $set: updatedFields },
        { new: true, runValidators: true }
      ).lean();
    }
    const posts = readJsonPosts();
    const index = posts.findIndex((p) => p.id === id);
    if (index === -1) return null;
    posts[index] = { ...posts[index], ...updatedFields };
    writeJsonPosts(posts);
    return posts[index];
  },

  async deletePost(id) {
    if (isMongoReady()) {
      const res = await Post.deleteOne({ id });
      return res.deletedCount > 0;
    }
    const posts = readJsonPosts();
    const filtered = posts.filter((p) => p.id !== id);
    if (filtered.length === posts.length) return false;
    writeJsonPosts(filtered);
    return true;
  },

  async incrementViews(id) {
    if (isMongoReady()) {
      return await Post.findOneAndUpdate(
        { id },
        { $inc: { views: 1 } },
        { new: true }
      ).lean();
    }
    const posts = readJsonPosts();
    const index = posts.findIndex((p) => p.id === id);
    if (index === -1) return null;
    posts[index].views = (posts[index].views || 0) + 1;
    writeJsonPosts(posts);
    return posts[index];
  },

  async addReaction(id, reactionKey) {
    if (isMongoReady()) {
      return await Post.findOneAndUpdate(
        { id },
        { $inc: { [`reactions.${reactionKey}`]: 1 } },
        { new: true }
      ).lean();
    }
    const posts = readJsonPosts();
    const index = posts.findIndex((p) => p.id === id);
    if (index === -1) return null;
    if (!posts[index].reactions) {
      posts[index].reactions = { fire: 0, insight: 0, shipped: 0, relatable: 0 };
    }
    posts[index].reactions[reactionKey] = (posts[index].reactions[reactionKey] || 0) + 1;
    writeJsonPosts(posts);
    return posts[index];
  },

  async addComment(id, commentObj) {
    if (isMongoReady()) {
      return await Post.findOneAndUpdate(
        { id },
        { $push: { comments: commentObj } },
        { new: true }
      ).lean();
    }
    const posts = readJsonPosts();
    const index = posts.findIndex((p) => p.id === id);
    if (index === -1) return null;
    if (!posts[index].comments) posts[index].comments = [];
    posts[index].comments.push(commentObj);
    writeJsonPosts(posts);
    return posts[index];
  }
};

module.exports = db;
