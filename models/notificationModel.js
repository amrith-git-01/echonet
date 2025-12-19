const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  toUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  fromUser:{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    required: true,
    enum: ['like', 'comment', 'follow', 'mention', 'save', 'post', 'reply']
  },
  post:{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Post',
    required: false,
    default: null
  },
  comment:{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Comment',
    required: false,
    default: null
  },
  reply:{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Comment',
    required: false,
    default: null
  },
  message:{
    type: String,
    required: true
  },
  read: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
},{
  versionKey: false
});

const Notification = mongoose.model('Notification', notificationSchema);
module.exports = Notification;