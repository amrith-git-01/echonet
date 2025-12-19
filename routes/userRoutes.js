const express = require('express');

// Controllers
const userController = require('./../controllers/userController');
const followController = require('./../controllers/followController');
const authController = require('./../controllers/authController');

// Routers
const profilePhotoRoutes = require('./../routes/profilePhotoRoutes');

const router = express.Router();

// Authentication routes
router.post('/signup', authController.signup);
router.post('/login', authController.login);
router.get('/logout', authController.protect, authController.logout);

// Password management routes
router.post('/forgotPassword', authController.forgotPassword);
router.patch('/resetPassword/:token', authController.resetPassword);

// Protect routes after this point
router.use(authController.protect);

// Updating routes
router.patch('/updateMyPassword', authController.updatePassword);
router.patch('/updateMe', userController.updateMe);

// Viewing other profiles
router.get('/profile/:id', userController.checkBlockedUser, authController.checkAccountPrivacy, userController.getProfile);

// Making account public/private
router.patch('/makePublic', userController.makeAccountPublic);
router.patch('/makePrivate', userController.makeAccountPrivate);

// Follow and unfollow routes
router.patch('/follow/:id', userController.checkBlockedUser, followController.followUser);
router.delete('/unfollow/:id', userController.checkBlockedUser, followController.unfollowUser);

// Followers and following lists
router.get('/followers/:id', followController.getFollowers);
router.get('/following/:id', followController.getFollowing);

router.patch('/block/:id', userController.blockUser);

router.delete('/unblock/:id', userController.unblockUser);

router.get('/getBlockedUsers', userController.getBlockedUsers);

// Admin routes for users
router.route('/')
  .get(userController.getAllUsers)
  .post(userController.createUser);

router.route('/:id')
  .get(userController.getUser)
  .patch(userController.updateUser)
  .delete(userController.deleteUser);

// Profile photo nested route
router.use('/:userId/profilePhoto', profilePhotoRoutes);

// Viewing current user profile
router.get('/me', userController.getMe);

module.exports = router;
