const express = require('express');
const highlightController = require('./../controllers/highlightController');
const authController = require('./../controllers/authController');

const router = express.Router();

router.use(authController.protect);

router.post('/createHighlight', highlightController.createHighlight);

router.patch('/:highlightId/addStory/:storyId', highlightController.addStory);

router.patch('/:highlightId/removeStory/:storyId', highlightController.removeStory);

router.patch('/updateHighlight/:id', highlightController.updateHighlight);

router.delete('/deleteHighlight/:id', highlightController.deleteHighlight);

router.get('/viewHighlights/:userId',
  authController.checkUserHighlights,
  highlightController.viewHighlights
)

router.get('/viewHighlight/:highlightId', 
  authController.checkUserHighlight, highlightController.viewHighlight
);

module.exports = router;