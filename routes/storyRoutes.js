const Story = require('./../models/storyModel');
const express = require('express');
const authController = require('./../controllers/authController');
const storyController = require('./../controllers/storyController');

const router = express.Router();

router.use(authController.protect);

router.post('/uploadStory', storyController.uploadStoryFile, storyController.uploadStory);

router.delete('/deleteStory/:id', storyController.deleteStory);

router.get('/viewStory/:id',
  authController.checkUserStory,
  storyController.viewStory
);

router.get('/getStoryInsights/:id', storyController.getStoryInsights);

router.get('/activeStories/:id',
  authController.checkUserStories, storyController.getActiveStories
);

router.get('/allStories',
  storyController.getAllStories
)

router.get('/getAllStories')

module.exports = router;