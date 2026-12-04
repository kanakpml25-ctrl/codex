const db = require('../config/db');

// Helper to calculate reading time
const calculateReadTime = (text) => {
  if (!text) return '1 min read';
  const words = text.trim().split(/\s+/).length;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return `${minutes} min read`;
};

/**
 * @route   POST /api/posts
 * @desc    Create a new blog post securely in database
 * @access  Private (JWT Required)
 */
const createPost = async (req, res) => {
  try {
    const { title, excerpt, content, category, tags, coverImage, status } = req.body;

    if (!title || title.trim().length < 4) {
      return res.status(400).json({
        success: false,
        message: 'Post title is required and must be at least 4 characters long.'
      });
    }

    if (!content || content.trim().length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Post content is required and must be at least 10 characters long.'
      });
    }

    const postAuthor = {
      id: req.user.id,
      name: req.user.name,
      avatar: req.user.avatar || 'assets/kanak.jpg',
      handle: req.user.handle || '@' + req.user.name.toLowerCase().replace(/[^a-z0-9]/g, '_'),
      role: req.user.role || 'Author'
    };

    const cleanTitle = title.trim();
    const cleanContent = content.trim();
    const fallbackCover = 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1100&q=80';

    const newPost = {
      id: 'story-' + Date.now(),
      title: cleanTitle,
      slug: cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      category: category || 'Architecture',
      tags: Array.isArray(tags) && tags.length > 0 ? tags : ['Engineering'],
      excerpt: excerpt && excerpt.trim() ? excerpt.trim() : cleanContent.substring(0, 140) + '...',
      content: cleanContent,
      coverImage: coverImage && coverImage.trim() ? coverImage.trim() : fallbackCover,
      author: postAuthor,
      status: status === 'draft' ? 'draft' : 'published',
      readTime: calculateReadTime(cleanContent),
      createdAt: new Date().toISOString(),
      views: 0,
      reactions: { fire: 0, insight: 0, shipped: 0, relatable: 0 },
      comments: []
    };

    const savedPost = await db.createPost(newPost);

    return res.status(201).json({
      success: true,
      message: 'Blog post created and stored in database!',
      post: savedPost
    });
  } catch (err) {
    console.error('Create Post Error:', err);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while creating blog post.'
    });
  }
};

/**
 * @route   GET /api/posts
 * @desc    Retrieve all blog posts from database (supports ?category= & ?search= & ?status=)
 * @access  Public
 */
const getPosts = async (req, res) => {
  try {
    const { category, search, status, sort } = req.query;
    const posts = await db.getPosts({ status, category, search, sort });
    const dbInfo = db.getStatus();

    return res.status(200).json({
      success: true,
      provider: dbInfo.provider,
      count: posts.length,
      posts: posts
    });
  } catch (err) {
    console.error('Get Posts Error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve blog posts from database.'
    });
  }
};

/**
 * @route   GET /api/posts/my (and GET /api/dashboard/posts)
 * @desc    Retrieve ONLY the logged-in user's blog posts & personal analytics
 * @access  Private (JWT Required)
 */
const getMyPosts = async (req, res) => {
  try {
    const { category, search, status, sort } = req.query;
    const posts = await db.getPosts({
      authorId: req.user.id,
      status,
      category,
      search,
      sort
    });
    const dbInfo = db.getStatus();

    const analytics = posts.reduce(
      (acc, p) => {
        const rx = p.reactions || {};
        acc.totalStories += 1;
        if (p.status === 'published') acc.publishedCount += 1;
        else acc.draftCount += 1;
        acc.totalViews += p.views || 0;
        acc.totalReactions +=
          (rx.fire || 0) + (rx.insight || 0) + (rx.shipped || 0) + (rx.relatable || 0);
        acc.totalComments += Array.isArray(p.comments) ? p.comments.length : 0;
        return acc;
      },
      {
        totalStories: 0,
        publishedCount: 0,
        draftCount: 0,
        totalViews: 0,
        totalReactions: 0,
        totalComments: 0
      }
    );

    return res.status(200).json({
      success: true,
      provider: dbInfo.provider,
      count: posts.length,
      analytics,
      posts
    });
  } catch (err) {
    console.error('Get My Posts Error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve your dashboard stories.'
    });
  }
};

/**
 * @route   GET /api/posts/:id
 * @desc    Get single blog post details by ID or slug (increments views in database)
 * @access  Public
 */
const getPostById = async (req, res) => {
  try {
    const existing = await db.findPostById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found.'
      });
    }

    const updated = await db.incrementViews(existing.id);

    return res.status(200).json({
      success: true,
      post: updated || existing
    });
  } catch (err) {
    console.error('Get Post By ID Error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve blog post details.'
    });
  }
};

/**
 * @route   PUT /api/posts/:id
 * @desc    Update an existing blog post (author ownership verified)
 * @access  Private (JWT Required)
 */
const updatePost = async (req, res) => {
  try {
    const existing = await db.findPostById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found.'
      });
    }

    // Ownership authorization check
    const isOwner = existing.author && existing.author.id === req.user.id;
    const isLead = req.user.role === 'Lead Author';
    if (existing.author && existing.author.id && !isOwner && !isLead) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only edit your own blog posts.'
      });
    }

    const { title, excerpt, content, category, tags, coverImage, status } = req.body;
    const updates = {};

    if (title && title.trim()) {
      updates.title = title.trim();
      updates.slug = title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    }
    if (excerpt !== undefined) updates.excerpt = excerpt.trim();
    if (content && content.trim()) {
      updates.content = content.trim();
      updates.readTime = calculateReadTime(content.trim());
    }
    if (category) updates.category = category;
    if (Array.isArray(tags)) updates.tags = tags;
    if (coverImage) updates.coverImage = coverImage.trim();
    if (status) updates.status = status === 'draft' ? 'draft' : 'published';
    updates.updatedAt = new Date().toISOString();

    const updatedPost = await db.updatePost(existing.id, updates);

    return res.status(200).json({
      success: true,
      message: 'Post updated successfully!',
      post: updatedPost
    });
  } catch (err) {
    console.error('Update Post Error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to update blog post.'
    });
  }
};

/**
 * @route   DELETE /api/posts/:id
 * @desc    Delete a blog post (author ownership verified)
 * @access  Private (JWT Required)
 */
const deletePost = async (req, res) => {
  try {
    const existing = await db.findPostById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found.'
      });
    }

    const isOwner = existing.author && existing.author.id === req.user.id;
    const isLead = req.user.role === 'Lead Author';
    if (existing.author && existing.author.id && !isOwner && !isLead) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only delete your own blog posts.'
      });
    }

    await db.deletePost(existing.id);

    return res.status(200).json({
      success: true,
      message: 'Post deleted from database!'
    });
  } catch (err) {
    console.error('Delete Post Error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete post.'
    });
  }
};

/**
 * @route   POST /api/posts/:id/react
 * @desc    React to a post (fire, insight, shipped, relatable)
 * @access  Public
 */
const addReaction = async (req, res) => {
  try {
    const existing = await db.findPostById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found.'
      });
    }

    const { reaction } = req.body;
    if (!['fire', 'insight', 'shipped', 'relatable'].includes(reaction)) {
      return res.status(400).json({
        success: false,
        message: "Invalid reaction type. Must be 'fire', 'insight', 'shipped', or 'relatable'."
      });
    }

    const updatedPost = await db.addReaction(existing.id, reaction);

    return res.status(200).json({
      success: true,
      reactions: updatedPost.reactions
    });
  } catch (err) {
    console.error('Add Reaction Error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to record reaction.'
    });
  }
};

/**
 * @route   POST /api/posts/:id/comments
 * @desc    Add a comment to a post
 * @access  Public
 */
const addComment = async (req, res) => {
  try {
    const existing = await db.findPostById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found.'
      });
    }

    const { author, text } = req.body;
    if (!author || !author.trim() || !text || !text.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Author name and comment text are required.'
      });
    }

    const newComment = {
      id: 'c-' + Date.now(),
      author: author.trim().slice(0, 80),
      text: text.trim().slice(0, 2000),
      date: new Date().toISOString()
    };

    const updatedPost = await db.addComment(existing.id, newComment);

    return res.status(201).json({
      success: true,
      comment: newComment,
      comments: updatedPost.comments
    });
  } catch (err) {
    console.error('Add Comment Error:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to add comment.'
    });
  }
};

module.exports = {
  createPost,
  getPosts,
  getMyPosts,
  getPostById,
  updatePost,
  deletePost,
  addReaction,
  addComment
};
