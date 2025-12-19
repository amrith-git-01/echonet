const Post = require('./../models/postModel');
const catchAsync = require('./../utils/catchAsync');
const AppError = require('./../utils/appError');
const { S3Client, PutObjectCommand,
  ListObjectsV2Command, DeleteObjectCommand
} = require('@aws-sdk/client-s3');
const multer = require('multer');
const User = require('../models/userModel');

// Configuring AWS S3
const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  }
});

// Configure multer to use memory storage
const multerFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image') || file.mimetype.startsWith('video')) {
    cb(null, true);
  } else {
    cb(new AppError('Not an image or video', 400), false);
  }
};

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: multerFilter,
  limits: { fileSize: 5 * 1024 * 1024 }
});

// Middleware to handle file upload
exports.uploadPostFiles = upload.array('files', 10);

// Controller to handle post creation
exports.uploadPost = catchAsync(async (req, res, next) => {
  const userId = req.user.id;
  const timeStampFolder = `Posts/${userId}/${Date.now()}`;

  if (!req.files || req.files.length === 0) {
    return next(new AppError('No files provided, please provide the files!', 400));
  }

  for (let file of req.files) {
    const uploadParams = {
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: `${timeStampFolder}/${Date.now()}_${file.originalname}`,
      Body: file.buffer,
      ContentType: file.mimetype,
      ACL: 'public-read'
    };

    const command = new PutObjectCommand(uploadParams);
    await s3.send(command);
  }

  const folderUrl = `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${timeStampFolder}`;

  const newPost = await Post.create({
    userId,
    type: req.body.type,
    url: folderUrl,
    caption: req.body.caption,
    hashtags: req.body.hashtags,
    location: req.body.location,
    tagged: req.body.tagged || []
  });

  await User.findByIdAndUpdate(userId, {
    $inc: { postCount: 1 }
  });

  res.status(201).json({
    status: 'success',
    message: 'Post created successfully',
    data: {
      post: newPost
    }
  });
});

exports.editPost = catchAsync(async (req, res, next) => {
  upload.array('files', 10)(req, res, async (err) => {
    if (err) {
      return next(new AppError('File upload failed!', 400));
    }
    const post = await Post.findById(req.params.id);
    if (!post) {
      return next(new AppError('No post found with that ID!', 400));
    }
    if (post.userId.toString() !== req.user.id) {
      return next(new AppError('You do not have permission to edit this post!', 403));
    }
    if (req.files && req.files.length > 0) {
      return next(new AppError('Cannot change media after uploading!', 400));
    }
    const updatedPost = await Post.findByIdAndUpdate(req.params.id, {
      caption: req.body.caption || post.caption,
      hashtags: req.body.hashtags || post.hashtags,
      location: req.body.location || post.location,
      tagged: req.body.tagged || post.tagged,
      edited: true
    }, { new: true, runValidators: true });

    res.status(200).json({
      status: 'success',
      message: 'Post edited successfully',
      data: {
        post: updatedPost
      }
    });
  });
});

exports.deletePost = catchAsync(async (req, res, next) => {
  const post = await Post.findById(req.params.id);

  if (!post) {
    return next(new AppError('No post found with that ID', 404));
  }

  if (post.userId.toString() !== req.user.id) {
    return next(new AppError('You do not have permission to delete this post!', 403));
  }

  const postFolderPath = post.url.replace(`https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/`, '');

  const listParams = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Prefix: postFolderPath
  }

  const listedObjects = await s3.send(new ListObjectsV2Command(listParams));

  if (!listedObjects.Contents || listedObjects.Contents.length === 0) {
    return next(new AppError('No files found with that ID', 404));
  }

  const deleteParams = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Delete: {
      Objects: []
    }
  }

  listedObjects.Contents.forEach(content => {
    deleteParams.Delete.Objects.push({ Key: content.Key });
  });

  const deleteCommand = new DeleteObjectsCommand(deleteParams);
  await s3.send(deleteCommand);

  await Post.findByIdAndDelete(req.params.id);

  await User.findByIdAndUpdate(req.user.id, {
    $inc: { postCount: -1 }
  });

  res.status(204).json({
    status: 'success',
    message: 'Post deleted successfully',
    data: null
  });
});

exports.viewPost = catchAsync(async (req, res, next) => {
  const post = await Post.findById(req.params.postId);
  if (!post) {
    return next(new AppError('No post found with that ID', 404));
  }

  if (post.userId.toString() !== req.user.id) {
    return next(new AppError('You do not have permission to view this post!', 403));
  }
  const postFolderPath = post.url.replace(`https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/`, '');

  const listParams = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Prefix: postFolderPath
  }

  const listedObjects = await s3.send(new ListObjectsV2Command(listParams));

  if (!listedObjects.Contents || listedObjects.Contents.length === 0) {
    return next(new AppError('No post found with that ID', 404));
  }

  const fileUrls = listedObjects.Contents.map((content) => {
    return `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${content.Key}`;
  });

  res.status(200).json({
    status: 'success',
    message: 'Files fetched successfully',
    data: {
      post: post,
      files: fileUrls
    }
  });
});

exports.viewPosts = catchAsync(async (req, res, next) => {
  const userId = req.params.userId;

  const userFolderPath = `Posts/${userId}/`;
  const listParams = {
    Bucket: process.env.AWS_BUCKET_NAME,
    Prefix: userFolderPath,
    Delimiter: '/'
  }

  const listedObjects = await s3.send(new ListObjectsV2Command(listParams));

  if (!listedObjects.CommonPrefixes || listedObjects.CommonPrefixes.length === 0) {
    return next(new AppError('No posts found with that ID', 404));
  }
  const userPosts = {};
  for (let prefixObj of listedObjects.CommonPrefixes) {
    const timeStampFolder = prefixObj.Prefix;
    const timeStamp = timeStampFolder.split('/').slice(-2, -1)[0];

    const timestampListParams = {
      Bucket: process.env.AWS_BUCKET_NAME,
      Prefix: timeStampFolder
    }

    const timeStampFiles = await s3.send(new ListObjectsV2Command(timestampListParams));

    const fileUrls = timeStampFiles.Contents.map((content) => {
      return `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${content.Key}`;
    });

    userPosts[timeStamp] = fileUrls;
  }

  res.status(200).json({
    status: 'success',
    message: 'Files fetched successfully',
    data: {
      posts: userPosts
    }
  });
});