const mongoose = require('mongoose');

const postSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  type: {
    type: String,
    required: true,
    enum: ['image', 'video']
  },
  url: {
    type: String,
    required: true,
    trim: true
  },
  caption: {
    type: String,
    required: true
  },
  hashtags: {
    type: [String],
    required: true
  },
  tagged: {
    type: [mongoose.Schema.Types.ObjectId],
    ref: 'User',
    required: false
  },
  location: {
    type: String,
    required: false
  },
  edited: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  likeCount: {
    type: Number,
    default: 0
  },
  commentCount: {
    type: Number,
    default: 0
  }
}, {
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
  versionKey: false
});

postSchema.virtual('likes', {
  ref: 'Like',
  localField: '_id',
  foreignField: 'postId',
  justOne: false
});

postSchema.virtual('comments', {
  ref: 'Comment',
  localField: '_id',
  foreignField: 'postId',
  justOne: false
});



const Post = mongoose.model('Post', postSchema);
module.exports = Post;