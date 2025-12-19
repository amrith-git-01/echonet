const Like = require('../models/postLikeModel');
const catchAsync = require('./../utils/catchAsync');
const AppError = require('./../utils/appError');
const Post = require('../models/postModel');

exports.likePost = catchAsync(async (req, res, next) => {
  const postId = req.params.id;
  const userId = req.user.id;

  const post = await Post.findById(postId);
  if (!post) {
    return next(new AppError('No post found with that ID', 404));
  }
  const like = await Like.findOne({ postId, userId });
  if (like) {
    return next(new AppError('You have already liked this post', 400));
  }
  const newLike = await Like.create({ postId, userId });
  post.likeCount += 1;
  await post.save();

  const user = await User.findById(userId);
  user.likedPostCount += 1;
  await user.save();

  res.status(201).json({
    status: 'success',
    message: 'Post liked successfully',
    data: {
      like: newLike
    }
  });
});

exports.unlikePost = catchAsync(async (req, res, next) => {
  const postId = req.params.id;
  const userId = req.user.id;

  const post = await Post.findById(postId);
  if (!post) {
    return next(new AppError('No post found with that ID', 404));
  }

  const like = await Like.findOne({ postId, userId });
  if (!like) {
    return next(new AppError('You have not liked this post', 400));
  }

  await Like.findByIdAndDelete(like._id);
  if (post.likeCount > 0) {
    post.likeCount -= 1;
  } else {
    post.likeCount = 0; 
  }
  await post.save();

  const user = await User.findById(userId);
  if (user.likedPostCount > 0) {
    user.likedPostCount -= 1;
  }
  await user.save();

  res.status(200).json({
    status: 'success',
    message: 'Post unliked successfully'
  });
});
