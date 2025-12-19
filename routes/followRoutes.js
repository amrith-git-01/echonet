const express = require('express');

const followController = require('./../controllers/followController');
const authController = require('./../controllers/authController');

const router = express.Router();

router.use(authController.protect);

router.get('/allfollows', followController.getAllFollows);

router.get('/getfollow/:id', followController.getFollow);

module.exports = router;