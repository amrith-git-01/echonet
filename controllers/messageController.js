const Message = require('./../models/messageModel');
const catchAsync = require('./../utils/catchAsync');
const AppError = require('./../utils/appError');

exports.sendMessage = catchAsync(async (req, res, next) => {
  const { receiverId, messageContent, media } = req.body;
  const senderId = req.user.id;

  const message = await exports.saveMessage(senderId, receiverId, messageContent, media);

  res.status(201).json({
    status: 'success',
    message: 'Message sent successfully',
    data: {
      message
    }
  });
});

exports.saveMessage = async (senderId, receiverId, messageContent, media = null) => {
  try {
    console.log('Attempting to save message...');
    
    const message = await Message.create({
      sender: senderId,
      receiver: receiverId,
      message: messageContent,
      media
    });

    if (!message) {
      console.error('Message creation failed');
      throw new AppError('Error sending the message', 400);
    }

    console.log('Message saved successfully:', message);
    return message;
  } catch (error) {
    console.error('Error saving message:', error);
    throw error;
  }
};


exports.getConversation = catchAsync(async (req, res, next) => {
  const { friendId } = req.params;
  const userId = req.user.id;
  const conversation = await Message.find({
    $or: [
      { sender: userId, receiver: friendId },
      { sender: friendId, receiver: userId }
    ]
  }).sort('createdAt');

  if (!conversation.length) {
    return next(new AppError('No conversation found', 404));
  }

  res.status(200).json({
    status: 'success',
    message: 'Conversation fetched successfully',
    data: {
      conversation
    }
  });
});
