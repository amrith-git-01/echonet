const HighLight = require('./../models/highlightModel');
const User = require('./../models/userModel');
const Story = require('./../models/storyModel');
const catchAsync = require('./../utils/catchAsync');
const AppError = require('./../utils/appError');

exports.createHighlight = catchAsync(async (req, res, next) => {
  const userId = req.user.id;
  const { title } = req.body;

  if (!title) {
    return next(new AppError('Please provide a title for the Highlight', 400));
  }
  const highlight = await HighLight.create({
    userId,
    title: req.body.title
  });
  if (!highlight) {
    return next(new AppError('Error creating the highlight', 400));
  }

  await User.findByIdAndUpdate(userId, {
    $inc: { highlightCount: 1 }
  });

  res.status(201).json({
    status: 'success',
    message: 'Highlight created successfully!',
    data: {
      highlight
    }
  });
});

exports.addStory = catchAsync(async (req, res, next) => {
  const { highlightId, storyId } = req.params;
  const userId = req.user.id;

  if (!storyId) {
    return next(new AppError('Please provide a story id', 400));
  }

  const highlight = await HighLight.findById(highlightId);
  if (!highlight) {
    return next(new AppError('No highlight found with that ID', 404));
  }
  if (highlight.userId.toString() !== userId) {
    return next(new AppError('You do not have permission to modify this highlight', 403));
  }

  if (highlight.stories.includes(storyId)) {
    return next(new AppError('Story already added to highlight', 400));
  }
  highlight.stories.push(storyId);
  highlight.storyCount += 1;

  const updatedHighlight = await highlight.save();

  res.status(200).json({
    status: 'success',
    message: 'Story added to highlight successfully!',
    data: {
      updatedHighlight
    }
  });
});

exports.removeStory = catchAsync(async (req, res, next) => {
  const { highlightId, storyId } = req.params;
  const userId = req.user.id;
  if (!storyId) {
    return next(new AppError('Please provide a story id', 400));
  }

  const highlight = await HighLight.findById(highlightId);
  if (!highlight) {
    return next(new AppError('No highlight found with that ID', 404));
  }
  if (highlight.userId.toString() !== userId) {
    return next(new AppError('You do not have permission to modify this highlight', 403));
  }

  if (!highlight.stories.includes(storyId)) {
    return next(new AppError('Story not found in highlight', 404));
  }
  const updatedHighlight = await HighLight.findByIdAndUpdate(highlightId,
    {
      $pull: { stories: storyId },
      $inc: { storyCount: -1 }
    },
    { new: true, runValidators: true }
  );

  res.status(200).json({
    status: 'success',
    message: 'Story removed from highlight successfully!',
    data: {
      updatedHighlight
    }
  });
});

exports.updateHighlight = catchAsync(async (req, res, next) => {
  const highlightId = req.params.id;
  const { title } = req.body;
  const userId = req.user.id;

  if (!title) {
    return next(new AppError('Please provide a title for the Highlight', 400));
  }
  const highlight = await HighLight.findById(highlightId);

  if (!highlight) {
    return next(new AppError('No highlight found with that ID', 404));
  }

  if (highlight.userId.toString() !== userId) {
    return next(new AppError('You do not have permission to modify this highlight', 403));
  }

  const updatedHighlight = await HighLight.findByIdAndUpdate(highlightId, {
    title
  }, {
    new: true,
    runValidators: true
  });

  res.status(200).json({
    status: 'success',
    message: 'Highlight updated successfully!',
    data: {
      updatedHighlight
    }
  });
});

exports.deleteHighlight = catchAsync(async (req, res, next) => {
  const highlightId = req.params.id;
  const userId = req.user.id;

  const highlight = await HighLight.findById(highlightId);

  if (!highlight) {
    return next(new AppError('No highlight found with that ID', 404));
  }

  if (highlight.userId.toString() !== userId) {
    return next(new AppError('You do not have permission to modify this highlight', 403));
  }

  await HighLight.findByIdAndDelete(highlightId);
  await User.findByIdAndUpdate(userId, {
    $inc: { highlightCount: -1 }
  }, {
    new: true,
    runValidators: true
  });

  res.status(204).json({
    status: 'success',
    message: 'Highlight deleted successfully!',
    data: {
      data: null
    }
  });
});

exports.viewHighlights = catchAsync(async (req, res, next) => {
  const userId = req.params.userId;
  const highlights = await HighLight.find({ userId }).select('title stories -_id');

  if (!highlights) {
    return next(new AppError('The user have no highlights posted!', 404));
  }
  res.status(200).json({
    status: 'success',
    message: 'Highlights fetched successfully!',
    data: {
      highlights
    }
  });
});

exports.viewHighlight = catchAsync(async (req, res, next) => {
  const { highlightId } = req.params;

  const highlight = await HighLight.findById(highlightId).select('-_id -createdAt').populate({
    path: 'stories',
    select: 'mediaUrl caption -_id',
  }).lean();

  if (!highlight) {
    return next(new AppError('No highlight found with that ID', 404));
  }

  highlight.stories = highlight.stories.map(story => {
    delete story.id;
    return story;
  });
  res.status(200).json({
    status: 'success',
    message: 'Highlight fetched successfully!',
    data: {
      highlight
    }
  });
});