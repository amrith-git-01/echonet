const express = require('express');
const messageController = require('../controllers/messageController');
const authController = require('../controllers/authController');

const router = express.Router();

router.use(authController.protect);

router.get('/inbox/:friendId', messageController.getConversation);

module.exports = router;