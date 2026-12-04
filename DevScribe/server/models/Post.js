const mongoose = require('mongoose');

const authorSubSchema = new mongoose.Schema(
  {
    id: { type: String },
    name: { type: String, required: true, trim: true },
    avatar: { type: String, default: 'assets/kanak.jpg' },
    handle: { type: String, trim: true },
    role: { type: String, default: 'Author' }
  },
  { _id: false }
);

const commentSubSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    author: { type: String, required: true, trim: true, maxlength: 80 },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    date: { type: String, default: () => new Date().toISOString() }
  },
  { _id: false }
);

const reactionsSubSchema = new mongoose.Schema(
  {
    fire: { type: Number, default: 0, min: 0 },
    insight: { type: Number, default: 0, min: 0 },
    shipped: { type: Number, default: 0, min: 0 },
    relatable: { type: Number, default: 0, min: 0 }
  },
  { _id: false }
);

const postSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    title: {
      type: String,
      required: [true, 'Post title is required'],
      trim: true,
      minlength: [4, 'Title must be at least 4 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters']
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      index: true
    },
    category: {
      type: String,
      trim: true,
      default: 'Architecture',
      index: true
    },
    tags: {
      type: [String],
      default: ['Engineering']
    },
    excerpt: {
      type: String,
      trim: true,
      maxlength: [600, 'Excerpt cannot exceed 600 characters']
    },
    content: {
      type: String,
      required: [true, 'Post content is required'],
      minlength: [10, 'Content must be at least 10 characters']
    },
    coverImage: {
      type: String,
      default: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1100&q=80'
    },
    author: {
      type: authorSubSchema,
      required: true
    },
    status: {
      type: String,
      enum: ['published', 'draft'],
      default: 'published',
      index: true
    },
    readTime: {
      type: String,
      default: '3 min read'
    },
    views: {
      type: Number,
      default: 0,
      min: 0
    },
    reactions: {
      type: reactionsSubSchema,
      default: () => ({ fire: 0, insight: 0, shipped: 0, relatable: 0 })
    },
    comments: {
      type: [commentSubSchema],
      default: []
    },
    createdAt: {
      type: String,
      default: () => new Date().toISOString()
    },
    updatedAt: {
      type: String
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      }
    }
  }
);

// Text index for fast database search across title, excerpt, and tags
postSchema.index({ title: 'text', excerpt: 'text', tags: 'text' });

module.exports = mongoose.models.Post || mongoose.model('Post', postSchema);
