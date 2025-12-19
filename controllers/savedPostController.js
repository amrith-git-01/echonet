const SavedPost = require('./../models/savedPostModel');
const catchAsync = require('./../utils/catchAsync');
const AppError = require('./../utils/appError');
const Post = require('../models/postModel');

const User = require('../models/userModel'); // Import user model

exports.savePost = catchAsync(async (req, res, next) => {
  const post = await Post.findById(req.params.postid);
  if (!post) {
    return next(new AppError('No post found with that ID', 404));
  }

  const existingSave = await SavedPost.findOne({
    postId: post.id,
    userId: req.user.id
  });
  if (existingSave) {
    return next(new AppError('You have already saved this post', 400));
  }

  const savedPost = await SavedPost.create({
    postId: post.id,
    userId: req.user.id
  });

  if (!savedPost) {
    return next(new AppError('Error saving the post', 400));
  }

  // Increment the user's saved post count
  const user = await User.findById(req.user.id);
  user.savedPostCount += 1;
  await user.save();

  res.status(201).json({
    status: 'success',
    message: 'Post saved successfully',
    data: {
      savedPost
    }
  });
});
exports.unsavePost = catchAsync(async (req, res, next) => {
  const savedPost = await SavedPost.findOne({
    postId: req.params.postid,
    userId: req.user.id
  });

  if (!savedPost) {
    return next(new AppError('You have not saved this post', 400));
  }

  // Decrement the user's saved post count
  const user = await User.findById(req.user.id);
  if (user.savedPostCount > 0) {
    user.savedPostCount -= 1;
  }
  await user.save();

  // Remove the saved post entry
  await SavedPost.findByIdAndDelete(savedPost.id);

  res.status(200).json({
    status: 'success',
    message: 'Post unsaved successfully'
  });
});

exports.showAllSavedPosts = catchAsync(async(req, res, next)=>{
  
});