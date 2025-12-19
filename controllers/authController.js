const jsonWebToken = require('./../services/jsonWebToken');
const User = require('./../models/userModel');
const Follow = require('./../models/followModel');
const AppError = require('./../utils/appError');
const crypto = require('crypto');
const catchAsync = require('./../utils/catchAsync');
const jwt = require('jsonwebtoken');
const Email = require('./../utils/email');

const { promisify } = require('util');
const Story = require('../models/storyModel');
const HighLight = require('../models/highlightModel');
const Post = require('../models/postModel');

exports.signup = catchAsync(async (req, res, next) => {
  const newUser = await User.create({
    username: req.body.username,
    email: req.body.email,
    password: req.body.password,
    passwordConfirm: req.body.passwordConfirm,
    fullName: req.body.fullName,
    phoneNumber: req.body.phoneNumber,
    bio: req.body.bio,
    gender: req.body.gender,
    location: req.body.location,
    birthday: req.body.birthday,
    role: req.body.role,
    followersCount: req.body.followersCount,
    followingCount: req.body.followingCount,
    postCount: req.body.postCount,
    accountCreatedAt: Date.now(),
    accountUpdatedAt: Date.now()
  });


  const url = `${req.protocol}://${req.get('host')}/me`;
  await new Email(newUser, url).sendWelcome();

  jsonWebToken.createSendToken(newUser, 201, res);
});

exports.login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return next(new AppError('Please provide email and password!'));
  }

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.correctPassword(password, user.password))) {
    return next(new AppError('Incorrect email or password!, Please try again...'));
  }
  if (user.accountStatus === 'inactive') {
    user.lastLogin = new Date();
    user.accountStatus = 'active';
    await user.save({ validateBeforeSave: false });
  }
  jsonWebToken.createSendToken(user, 200, res);
});

exports.logout = catchAsync(async (req, res, next) => {
  const user = req.user;
  if (!user) {
    return next(new AppError('User not found!'));
  }
  user.accountStatus = 'inactive';
  await user.save({ validateBeforeSave: false });
  res.clearCookie('jwt');
  res.status(200).json({
    status: 'success',
    message: "You have been logged out successfully!"
  });
});

exports.protect = catchAsync(async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }
  else if (req.cookies.jwt) {
    token = req.cookies.jwt;
  }

  if (!token) {
    return next(new AppError('You are not logged in!, please login to get access.', 401));
  }

  const decoded = await promisify(jwt.verify)(token, process.env.JWT_SECRET);

  const freshUser = await User.findById(decoded.id);
  if (!freshUser) {
    return next(new AppError('The user belonging to the token no longer exists', 401));
  }
  if (freshUser.accountStatus === 'inactive') {
    return next(new AppError('Your account has not logged in. Please login to do this action!', 401));
  }

  if (freshUser.changedPasswordAfter(decoded.iat)) {
    return next(new AppError('User recently changed password, please login again', 401));
  }

  req.user = freshUser;
  next();
});

exports.restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action', 403));
    }
    next();
  }
}

exports.forgotPassword = catchAsync(async (req, res, next) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user) {
    return next(new AppError('There is no user with that email address', 404));
  }
  user.accountUpdatedAt = new Date();
  const resetToken = user.createPasswordResetToken();
  await user.save({ validateBeforeSave: false });
  try {
    const resetURL = `${req.protocol}://${req.get('host')}/api/v1/users/resetPassword/${resetToken}`;
    await new Email(user, resetURL).sendPasswordReset();
  }
  catch (err) {
    user.resetPasswordToken = undefined;
    user.resetPasswordTokenExpires = undefined;
    await user.save({ validateBeforeSave: false });

    return next(new AppError('There was an error sending the email. Try again later!', 500));
  }

  res.status(200).json({
    status: 'success',
    message: 'Token successfully sent to the Email!'
  });
});

exports.resetPassword = catchAsync(async (req, res, next) => {
  const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');
  console.log(hashedToken);
  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordTokenExpires: { $gt: Date.now() }
  });
  console.log(user);
  if (!user) {
    return next(new AppError('Token is invalid or has expired!', 400));
  }
  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;
  user.accountUpdatedAt = Date.now();
  user.resetPasswordToken = undefined;
  user.resetPasswordTokenExpires = undefined;
  user.accountUpdatedAt = new Date();
  await user.save();

  jsonWebToken.createSendToken(user, 200, res);
});

exports.updatePassword = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id).select('+password');
  if (!(user.correctPassword(req.body.passwordCurrent, user.password))) {
    return next(new AppError('Your current password is wrong', 401));
  }

  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;
  user.accountUpdatedAt = new Date();
  await user.save();

  jsonWebToken.createSendToken(user, 200, res);
});

exports.checkAccountPrivacy = catchAsync(async (req, res, next) => {
  const privacyUser = await User.findById(req.params.id);

  if (!privacyUser) {
    return next(new AppError("No Account found with that ID", 404));
  }

  if (privacyUser.privacy === 'public') {
    return next();
  }

  const isFollowing = await Follow.findOne({ follower: req.user.id, following: privacyUser.id });

  if (isFollowing || req.user.id === privacyUser.id.toString()) {
    return next();
  }
  return next(new AppError('This account is private, follow this account to view the profile!', 400));
});

exports.checkUserStory = catchAsync(async (req, res, next) => {
  const storyId = req.params.id;
  const userId = req.user.id;

  const story = await Story.findById(storyId);
  if (!story) {
    return next(new AppError("No story found with that ID", 404));
  }
  const targetUserId = story.userId;
  const [currentUser, targetUser] = await Promise.all([
    User.findById(userId),
    User.findById(targetUserId)
  ]);
  if (!currentUser || !targetUser) {
    return next(new AppError("No user found with that ID", 404));
  }

  if (currentUser.blockedUsers.includes(targetUserId) || targetUser.blockedUsers.includes(userId)) {
    return next(new AppError('You do not have access to this user\'s content', 403));
  }

  if (targetUser.privacy === 'public') {
    return next();
  }
  const isFollowing = await Follow.findOne({
    follower: userId,
    following: targetUserId
  });
  if (isFollowing || req.user.id === targetUser.id.toString()) {
    return next();
  }

  return next(new AppError('This account is private, follow this account to view the profile!', 400));
});

exports.checkUserStories = catchAsync(async (req, res, next) => {
  const targetUserId = req.params.id;
  const userId = req.user.id;

  const [currentUser, targetUser] = await Promise.all([
    User.findById(userId),
    User.findById(targetUserId)
  ]);

  if (!currentUser || !targetUser) {
    return next(new AppError("No user found with that ID", 404));
  }

  if (currentUser.blockedUsers.includes(targetUserId) || targetUser.blockedUsers.includes(userId)) {
    return next(new AppError('You do not have access to this user\'s story', 403));
  }
  if (targetUser.privacy === 'public') {
    return next();
  }

  const isFollowing = await Follow.findOne({
    follower: userId,
    following: targetUserId
  });

  if (isFollowing || req.user.id === targetUser.id.toString()) {
    return next();
  }

  return next(new AppError('This account is private, follow this account to view the profile!', 400));
});

exports.checkUserHighlights = catchAsync(async (req, res, next) => {
  const targetUserId = req.params.userId;
  const userId = req.user.id;

  const [currentUser, targetUser] = await Promise.all([
    User.findById(userId),
    User.findById(targetUserId)
  ]);

  if (!currentUser || !targetUser) {
    return next(new AppError("No user found with that ID", 404));
  }

  if (currentUser.blockedUsers.includes(targetUserId) || targetUser.blockedUsers.includes(userId)) {
    return next(new AppError('You do not have access to this user\'s highlight', 403));
  }

  if (targetUser.privacy === 'public') {
    return next();
  }

  const isFollowing = await Follow.findOne({
    follower: userId,
    following: targetUserId
  });

  if (isFollowing || req.user.id === targetUser.id.toString()) {
    return next();
  }

  return next(new AppError('This account is private, follow this account to view the story!', 400));

});

exports.checkUserHighlight = catchAsync(async (req, res, next) => {
  const highlightId = req.params.highlightId;
  const userId = req.user.id;
  const highlight = await HighLight.findById(highlightId);

  if (!highlight) {
    return next(new AppError("No highlight found with that ID", 404));
  }

  const targetUserId = highlight.userId;

  const [currentUser, targetUser] = await Promise.all([
    User.findById(userId),
    User.findById(targetUserId)
  ]);

  if (!currentUser || !targetUser) {
    return next(new AppError("No user found with that ID", 404));
  }

  if (currentUser.blockedUsers.includes(targetUserId) || targetUser.blockedUsers.includes(userId)) {
    return next(new AppError('You do not have access to this user\'s highlight', 403));
  }

  if (targetUser.privacy === 'public') {
    return next();
  }

  const isFollowing = await Follow.findOne({
    follower: userId,
    following: targetUserId
  });

  if (isFollowing || req.user.id === targetUser.id.toString()) {
    return next();
  }

  return next(new AppError('This account is private, follow this account to view the highlight!', 400));
});

exports.checkUserPost = catchAsync(async (req, res, next) => {
  const postId = req.params.postId;
  const userId = req.user.id;
  const post = await Post.findById(postId);

  if (!post) {
    return next(new AppError("No post found with that ID", 404));
  }

  const targetUserId = post.userId;

  const [currentUser, targetUser] = await Promise.all([
    User.findById(userId),
    User.findById(targetUserId)
  ]);

  if (!currentUser || !targetUser) {
    return next(new AppError("No user found with that ID", 404));
  }

  if (currentUser.blockedUsers.includes(targetUserId) || targetUser.blockedUsers.includes(userId)) {
    return next(new AppError('You do not have access to this user\'s post', 403));
  }

  if (targetUser.privacy === 'public') {
    return next();
  }

  const isFollowing = await Follow.findOne({
    follower: userId,
    following: targetUserId
  });

  if (isFollowing || req.user.id === targetUser.id.toString()) {
    return next();
  }

  return next(new AppError('This account is private, follow this account to view the post!', 400));
});

exports.checkUserPosts = catchAsync(async (req, res, next) => {
  const targetUserId = req.params.userId;
  const userId = req.user.id;

  const [currentUser, targetUser] = await Promise.all([
    User.findById(userId),
    User.findById(targetUserId)
  ]);

  if (!currentUser || !targetUser) {
    return next(new AppError("No user found with that ID", 404));
  }

  if (currentUser.blockedUsers.includes(targetUserId) || targetUser.blockedUsers.includes(userId)) {
    return next(new AppError('You do not have access to this user\'s posts', 403));
  }

  if (targetUser.privacy === 'public') {
    return next();
  }

  const isFollowing = await Follow.findOne({
    follower: userId,
    following: targetUserId
  });

  if (isFollowing || req.user.id === targetUser.id.toString()) {
    return next();
  }

  return next(new AppError('This account is private, follow this account to view the posts!', 400));
});