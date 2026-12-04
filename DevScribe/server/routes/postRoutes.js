const express = require('express');
const router = express.Router();
const postController = require('../controllers/postController');
const { requireAuth } = require('../middleware/authMiddleware');

// Public Blog Retrieval routes
router.get('/', postController.getPosts);
router.get('/:id', postController.getPostById);

// Protected Blog Management routes (JWT Required)
router.post('/', requireAuth, postController.createPost);
router.put('/:id', requireAuth, postController.updatePost);
router.delete('/:id', requireAuth, postController.deletePost);

// Social Engagement routes
router.post('/:id/react', postController.addReaction);
router.post('/:id/comments', postController.addComment);

module.exports = router;
