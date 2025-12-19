const User = require('./../models/userModel');
const Follow = require('./../models/followModel');
const catchAsync = require('./../utils/catchAsync');
const factory = require('./handlerFactory');
const filterBody = require('./../services/filterBody');
const AppError = require('./../utils/appError');

//Admin controllers
//getting all users
exports.getAllUsers = factory.getAll(User);

//getting user
exports.getUser = factory.getOne(User);

//creating user
exports.createUser = factory.createOne(User);

//updating user
exports.updateUser = factory.updateOne(User);

//deleting user
exports.deleteUser = factory.deleteOne(User);

//user controllers
//updating user data
exports.updateMe = catchAsync(async (req, res, next) => {
  if (req.body.password || req.body.passwordConfirm) {
    return next(new AppError('This route is not for updating password. Please use /updateMyPassword route instead', 400));
  }

  const filteredBody = filterBody.filterObj(req.body, 'username', 'email', 'phoneNumber', 'fullName', 'bio', 'gender', 'location', 'birthday');
  filteredBody.accountUpdatedAt = new Date();

  const updatedUser = await User.findByIdAndUpdate(req.user.id, filteredBody, {
    new: true,
    runValidators: true
  });

  res.status(200).json({
    status: 'success',
    data: {
      user: updatedUser
    }
  });
});

exports.getProfile = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    return next(new AppError('No user found with that  Id', 404));
  }

  res.status(200).json({
    status: 'success',
    data: {
      user: {
        username: user.username,
        bio: user.bio,
        fullName: user.fullName,
        profilePhoto: user.profilePhoto,
        birthday: user.birthaday,
        location: user.location,
        followersCount: user.followersCount,
        followers: user.followers,
        followingCount: user.followingCount,
        following: user.following,
        postCount: user.postCount,
        posts: user.posts,
        privacy: user.privacy
      }
    }
  })
});

exports.getMe = catchAsync(async (req, res, next) => {
  const user = User.findById(req.user.id).select('-__v -password -passwordConfirm -role ');
  if (!user) {
    return next(new AppError('No user found!', 404));
  }
  res.status(200).json({
    status: 'success',
    data: {
      user
    }
  });
});

exports.makeAccountPublic = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    return next(new AppError('No user found!', 404));
  }

  if (user.privacy === 'public') {
    return next(new AppError('The account is already set to public privacy!', 400));
  }
  user.privacy = 'public';
  await user.save({ validateBeforeSave: false });
  res.status(200).json({
    status: 'success',
    message: 'The account\'s privacy is changed to public'
  });
});

exports.makeAccountPrivate = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    return next(new AppError('No user found!', 404));
  }

  if (user.privacy === 'private') {
    return next(new AppError('The account is already set to private privacy!', 400));
  }
  user.privacy = 'private';
  await user.save({ validateBeforeSave: false });
  res.status(200).json({
    status: 'success',
    message: 'The account\'s privacy is changed to private'
  });
});

exports.blockUser = catchAsync(async (req, res, next) => {
  const blockerID = req.user.id;
  const blockedID = req.params.id;

  if (blockerID === blockedID) {
    return next(new AppError('You cannot block yourself!', 400));
  }

  const blockedUser = await User.findById(blockedID);
  if (!blockedUser) {
    return next(new AppError('No user found with that ID', 404));
  }
  const blockingUser = await User.findById(blockerID);
  if (blockingUser.blockedUsers.includes(blockedID)) {
    return next(new AppError('User is already blocked', 400));
  }

  await User.findByIdAndUpdate(blockerID, { $push: { blockedUsers: blockedID } });

  await Follow.findOneAndDelete({ follower: blockerID, following: blockedID });

  res.status(200).json({
    status: 'success',
    message: 'You have blocked this user'
  });
});

exports.unblockUser = catchAsync(async (req, res, next) => {
  const blockerID = req.user.id;
  const blockedID = req.params.id;

  await User.findByIdAndUpdate(blockerID, {
    $pull: { blockedUsers: blockedID }
  });

  res.status(200).json({
    status: 'success',
    message: 'You have unblocked this user'
  });
});

exports.getBlockedUsers = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id).populate('blockedUsers', 'username profilePhoto bio');

  res.status(200).json({
    status: 'success',
    data: user.blockedUsers
  });
});

exports.checkBlockedUser = catchAsync(async (req, res, next) => {
  const currentUserID = req.user.id;
  const targetUserID = req.params.id;

  const [currentUser, targetUser] = await Promise.all(
    [
      User.findById(currentUserID),
      User.findById(targetUserID)
    ]
  );
  if (!currentUser || !targetUser) {
    return next(new AppError('No user found with that ID', 404));
  }

  if (currentUser.blockedUsers.includes(targetUserID) || targetUser.blockedUsers.includes(currentUserID)) {
    return next(new AppError('This user is blocked', 403));
  }
  next();
});