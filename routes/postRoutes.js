const express = require('express');
const postController = require('./../controllers/postController');
const authController = require('./../controllers/authController');
const likeController = require('./../controllers/likeController');
const commentRoutes = require('./commentRoutes');
const savedRoutes = require('./savedPostRoutes');

const router = express.Router();

router.use(authController.protect);

router.post('/uploadPost', postController.uploadPostFiles, postController.uploadPost);

router.get('/viewPost/:postId',
  authController.checkUserPost,
  postController.viewPost
);

router.get('/viewAllPosts/:userId',
  authController.checkUserPosts,
  postController.viewPosts
);

router.patch('/editPost/:id', postController.editPost);

router.delete('/deletePost/:id', postController.deletePost);

router.post('/likePost/:id', likeController.likePost);
router.delete('/unlikePost/:id', likeController.unlikePost);

router.use('/savedPost', savedRoutes);

router.use('/comment', commentRoutes);


//admin routes
// router.use(authController.restrictTo('admin'));
// router
//   .route('/')
//   .get(postController.getAllPosts)
//   .post(postController.createPost);

// router
//   .route('/:id')
//   .get(postController.getPost)
//   .patch(postController.updatePost)
//   .delete(postController.deletePost);

module.exports = router;

