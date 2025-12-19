const Follow = require('./../models/followModel');
const User = require('./../models/userModel');
const factory = require('./handlerFactory');
const catchAsync = require('./../utils/catchAsync');
const AppError = require('./../utils/appError');

exports.getAllFollows = factory.getAll(Follow);

exports.getFollow = factory.getOne(Follow);

exports.followUser = catchAsync(async (req, res, next) => {
  const followerID = req.user.id;
  const followingID = req.params.id;

  if (followerID === followingID) {
    return next(new AppError('You cannot follow yourself', 400));
  }

  const following = await User.findById(followingID);
  if (!following) {
    return next(new AppError('No user found with that ID', 404));
  }

  const existing = await Follow.findOne({ follower: followerID, following: followingID });
  if (existing) {
    return next(new AppError('You are already following this user', 400));
  }

  await Follow.create({ follower: followerID, following: followingID });

  await User.findByIdAndUpdate(followerID, { $inc: { followingCount: 1 } });
  await User.findByIdAndUpdate(followingID, { $inc: { followersCount: 1 } });

  res.status(200).json({
    status: 'success',
    message: 'You are now following this user'
  });
});

exports.unfollowUser = catchAsync(async (req, res, next) => {
  const followerID = req.user.id;
  const followingID = req.params.id;

  if (followerID === followingID) {
    return next(new AppError('You cannot unfollow yourself!'));
  }

  const existingFollow = await Follow.findOne({ follower: followerID, following: followingID });

  if (!existingFollow) {
    return next(new AppError('You are not following this user!'));
  }

  await Follow.deleteOne({ follower: followerID, following: followingID });

  await User.findByIdAndUpdate(followerID, { $inc: { followingCount: -1 } });
  await User.findByIdAndUpdate(followingID, { $inc: { followersCount: -1 } });

  res.status(200).json({
    status: 'success',
    message: 'You have unfollowed this user'
  });
});

exports.getFollowers = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    return next(new AppError('No user found with that ID', 404));
  }
  const followers = await Follow.find({ following: req.params.id }).populate({
    path: 'follower',
    select: 'username profilePhoto bio'
  });

  const followerDetails = followers.map(follow=>({
    _id: follow.follower._id,
    username: follow.follower.username,
    profilePhoto: follow.follower.profilePhoto,
    bio: follow.follower.bio
  }));

  res.status(200).json({
    status: 'success',
    results: user.followersCount,
    data: {
      followerDetails
    }
  });
});

exports.getFollowing = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    return next(new AppError('No user found with that ID', 404));
  }
  const following = await Follow.find({ follower: req.params.id }).populate({
    path: 'following',
    select: 'username profilePhoto bio'
  });

  const followingDetails = following.map(follow=>({
    _id: follow.following._id,
    username: follow.following.username,
    profilePhoto: follow.following.profilePhoto,
    bio: follow.following.bio
  }));

  res.status(200).json({
    status: 'success',
    results: user.followingCount,
    data: {
      followingDetails
    }
  });
});