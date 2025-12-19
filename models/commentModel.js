const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  postId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Post',
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  content: {
    type: String,
    required: [true, 'Comment cannot be empty']
  },
  likeCount: {
    type: Number,
    default: 0
  },
  edited: {
    type: Boolean,
    default: false
  },
  replyTo:{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Comment',
    required: false,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
}, {
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
  versionKey: false
});

commentSchema.virtual('replies', {
  ref: 'Comment',
  foreignField: 'replyTo',
  localField: '_id',
  justOne: false
});

const Comment = mongoose.model('Comment', commentSchema);
module.exports = Comment;