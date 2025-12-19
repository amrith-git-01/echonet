const Comment = require('./../models/commentModel');
const Post = require('./../models/postModel');
const CommentLike = require('./../models/commentLikeModel');
const catchAsync = require('./../utils/catchAsync');
const AppError = require('./../utils/appError');

exports.postComment = catchAsync(async (req, res, next) => {
  const post = await Post.findById(req.params.postId);
  if (!post) {
    return next(new AppError('No post found with that ID', 404));
  }
  const comment = await Comment.create({
    postId: post.id,
    userId: req.user.id,
    content: req.body.content
  });
  if (!comment) {
    return next(new AppError('Error posting the comment', 400));
  }

  post.commentCount += 1;
  await post.save();

  const user = await User.findById(req.user.id);
  user.commentCount += 1;
  await user.save();

  res.status(201).json({
    status: 'success',
    message: 'Comment posted successfully',
    data: {
      comment
    }
  });
});

exports.editComment = catchAsync(async (req, res, next) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment) {
    return next(new AppError('No comment found with that ID', 404));
  }
  if (comment.userId.toString() !== req.user.id) {
    return next(new AppError('You do not have permission to edit this comment', 403));
  }
  const time = 10 * 60 * 1000;
  if (Date.now() - comment.createdAt.getTime() > time) {
    return next(new AppError('You cannot edit the comment after 10 minutes!', 400));
  }

  comment.content = req.body.content;
  comment.edited = true;
  await comment.save();

  res.status(200).json({
    status: 'success',
    message: 'Comment edited successfully',
    data: {
      comment
    }
  });
});

exports.deleteComment = catchAsync(async (req, res, next) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment) {
    return next(new AppError('No comment found with that ID', 404));
  }
  if (comment.userId.toString() !== req.user.id) {
    return next(new AppError('You do not have permission to delete this comment', 403));
  }

  const post = await Post.findById(comment.postId);
  if (!post) {
    return next(new AppError('No post found with that ID', 404));
  }
  await Comment.findByIdAndDelete(req.params.id);

  post.commentCount -= 1;
  await post.save();

  const user = await User.findById(req.user.id);
  if (user.commentCount > 0) {
    user.commentCount -= 1;
  }
  await user.save();

  res.status(200).json({
    status: 'success',
    message: 'Comment deleted successfully'
  });
});

exports.likeComment = catchAsync(async (req, res, next) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment) {
    return next(new AppError('No comment found with that ID', 404));
  }
  const like = await CommentLike.findOne({ commentId: req.params.id, userId: req.user.id });

  if (like) {
    return next(new AppError('You have already liked this comment', 400));
  }
  const newLike = await CommentLike.create({
    commentId: req.params.id,
    userId: req.user.id,
  });
  if (!newLike) {
    return next(new AppError('Error liking the comment', 400));
  }

  comment.likeCount += 1;
  await comment.save();

  res.status(201).json({
    status: 'success',
    message: 'Comment liked successfully',
    data: {
      like: newLike
    }
  });
});

exports.unlikeComment = catchAsync(async (req, res, next) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment) {
    return next(new AppError('No comment found with that ID', 404));
  }
  const like = await CommentLike.findOne({ commentId: req.params.id, userId: req.user.id });

  if (!like) {
    return next(new AppError('You have not liked this comment', 400));
  }

  await CommentLike.findByIdAndDelete(like._id);

  comment.likeCount -= 1;
  await comment.save();

  res.status(200).json({
    status: 'success',
    message: 'Comment unliked successfully'
  });
});

exports.getCommentsUnderAPost = catchAsync(async (req, res, next) => {
  const post = await Post.findById(req.params.id);
  if (!post) {
    return next(new AppError('No post foun with that Id', 404));
  }

  const comments = await Comment.find({ postId: req.params.id });
  if (!comments) {
    return next(new AppError('Error fetching the comments', 404));
  }

  res.status(200).json({
    status: 'success',
    message: 'Comments fetched successfully',
    data: {
      comments
    }
  });
});

exports.postReply = catchAsync(async (req, res, next) => {
  const commentId = req.params.id;
  const content = req.body.content;

  const parentComment = await Comment.findById(commentId);

  if (!parentComment) {
    return next(new AppError('No comment '));
  }

  const reply = await Comment.create({
    postId: parentComment.postId,
    userId: req.user.id,
    content,
    replyTo: commentId
  });

  res.status(201).json({
    status: 'success',
    message: 'Reply created successfully',
    data: {
      reply
    }
  });
});
