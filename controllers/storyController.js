const Story = require('./../models/storyModel');
const User = require('../models/userModel');
const View = require('../models/storyViewModel');
const catchAsync = require('./../utils/catchAsync');
const AppError = require('./../utils/appError');
const multer = require('multer');
const sharp = require('sharp');
const { S3Client, PutObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } = require('@aws-sdk/client-s3');
const { addStoryExpirationJob } = require('../services/storyExpirationJob');

// Configuring AWS S3
const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});

// Filter for multer to accept only images or videos
const multerFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image') || file.mimetype.startsWith('video')) {
    cb(null, true);
  } else {
    cb(new AppError('Not an image or video', 400), false);
  }
};

// Set up multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: multerFilter,
  limits: { fileSize: 20 * 1024 * 1024 }
});

exports.uploadStoryFile = upload.single('file');

exports.uploadStory = catchAsync(async (req, res, next) => {
  if (!req.file) {
    return next(new AppError('No file provided, please provide the file', 400));
  }

  const userId = req.user.id;
  const timeStampFolder = `Stories/${userId}/${Date.now()}`;

  let processedBuffer = req.file.buffer;

  // Resize image if it's an image
  if (req.file.mimetype.startsWith('image')) {
    processedBuffer = await sharp(req.file.buffer)
      .resize(1080, 1920)
      .toFormat('jpeg', { quality: 90 })
      .toBuffer();
  }

  // Upload the processed file to S3
  const uploadParams = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Key: `${timeStampFolder}/${req.file.originalname}`,
    Body: processedBuffer,
    ContentType: req.file.mimetype,
    ACL: 'public-read'
  };

  const command = new PutObjectCommand(uploadParams);
  await s3.send(command);

  // Generate the file URL
  const fileUrl = `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${uploadParams.Key}`;

  // Save the story to the database
  const newStory = await Story.create({
    userId,
    mediaUrl: fileUrl,
    type: req.file.mimetype.startsWith('image') ? 'image' : 'video',
    caption: req.body.caption
  });

  addStoryExpirationJob(newStory.id);

  // Increment the user's story count
  await User.findByIdAndUpdate(userId, {
    $inc: { storyCount: 1 }
  },{
    new: true,
    runValidators: true
  });

  // Send response to client
  res.status(201).json({
    status: 'success',
    message: 'Story uploaded successfully',
    data: {
      story: newStory
    }
  });
});

exports.deleteStory = catchAsync(async (req, res, next) => {
  const userId = req.user.id;
  const storyId = req.params.id;
  const story = await Story.findById(storyId);
  if (!story) {
    return next(new AppError('No story found with that ID', 404));
  }

  if (story.userId.toString() !== req.user.id) {
    return next(new AppError('You do not have permission to delete the story!', 403));
  }

  const storyFolderPath = story.mediaUrl.replace(`https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/`, '');

  const listParams = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Prefix: storyFolderPath
  }

  const listedObjects = await s3.send(new ListObjectsV2Command(listParams));

  if (!listedObjects || listedObjects.Contents.length === 0) {
    return next(new AppError('No story found with that ID', 404));
  }

  const deleteParams = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Delete: {
      Objects: listedObjects.Contents.map(Content => ({ Key: Content.Key }))
    }
  }

  const deleteCommand = new DeleteObjectsCommand(deleteParams);
  await s3.send(deleteCommand);

  await Story.findByIdAndDelete(storyId);

  await User.findByIdAndUpdate(userId, {
    $inc: { storyCount: -1 }
  },{
    new: true,
    runValidators: true
  });

  res.status(204).json({
    status: 'success',
    message: 'Story deleted successfully',
    data: null
  });
});

exports.viewStory = catchAsync(async (req, res, next) => {
  const storyId = req.params.id;
  const userId = req.user.id;

  const story = await Story.findById(storyId);

  if (!story) {
    return next(new AppError('No story found with that ID', 404));
  }

  if (story.expired) {
    return next(new AppError('The story has expired!', 410));
  }

  const existingView = await View.findOne({ storyId, userId });
  if (!existingView) {
    await View.create({
      storyId: story.id,
      userId: req.user.id
    });

    story.viewCount += 1;
    await story.save();
  }

  res.status(200).json({
    status: 'success',
    data: {
      story
    }
  });
});

exports.getStoryInsights = catchAsync(async (req, res, next) => {
  const userId = req.user.id;
  const storyId = req.params.id;

  const story = await Story.findById(storyId);
  if (!story) {
    return next(new AppError('No story found with that ID', 404));
  }
  if (story.expired) {
    return next(new AppError('The story has expired!', 410));
  }
  if (story.userId.toString() !== userId) {
    return next(new AppError('You do not have permission to access this story', 403));
  }
  const views = await View.find({ storyId }).populate({
    path: 'userId',
    select: 'username profilePhoto'
  });

  const viewers = views.map(view => ({
    username: view.userId.username,
    profilePhoto: view.userId.profilePhoto,
    viewedAt: view.viewedAt
  }));

  res.status(200).json({
    status: 'success',
    data: {
      viewCount: story.viewCount,
      viewers
    }
  });
});

exports.getActiveStories = catchAsync(async (req, res, next) => {
  const userId = req.params.id;

  const user = await User.findById(userId);
  if (!user) {
    return next(new AppError('No user found with that ID', 404));
  }

  const activeStories = await Story.find({
    userId,
    expired: false
  }).select('userId mediaUrl caption');

  if (!activeStories.length) {
    return next(new AppError('User has not posted any story!', 404));
  }
  const filteredStories = activeStories.map(story => {
    const { _id, id, ...storyWithoutId } = story.toObject();
    return storyWithoutId
  });

  res.status(200).json({
    status: 'success',
    data: {
      filteredStories
    }
  });
});

exports.getAllStories = catchAsync(async (req, res, next) => {
  const userId = req.user.id;

  const stories = await Story.find({
    userId
  }).select('mediaUrl caption createdAtn expired');

  if (!stories.length) {
    return next(new AppError('User has not posted any story!', 404));
  }

  const filteredStories = stories.map(story => {
    const { _id, id, ...storyWithoutId } = story.toObject();
    return storyWithoutId;
  });

  res.status(200).json({
    status: 'success',
    data: {
      filteredStories
    }
  });
});