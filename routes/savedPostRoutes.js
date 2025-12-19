const express = require('express');
const savedPostController = require('../controllers/savedPostController');
const authController = require('../controllers/authController');

const router = express.Router();

router.use(authController.protect);

router.post('/save/:postid', savedPostController.savePost);

router.delete('/unsave/:postid', savedPostController.unsavePost);

router.get('/allSavedPosts', savedPostController.showAllSavedPosts);

module.exports = router;