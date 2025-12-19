const express = require('express');
const commentController = require('./../controllers/commentController');
const authController = require('./../controllers/authController');

const router = express.Router();

router.use(authController.protect);

router.post('/postComment/:postId', commentController.postComment);

router.patch('/editComment/:id', commentController.editComment);

router.delete('/deleteComment/:id', commentController.deleteComment);

router.post('/likeComment/:id', commentController.likeComment);

router.delete('/unlikeComment/:id', commentController.unlikeComment);

router.get('/getCommentsUnderAPost/:id', commentController.getCommentsUnderAPost);

router.post('/postReply/:id', commentController.postReply);

module.exports = router;