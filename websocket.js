const WebSocket = require('ws');
const Redis = require('ioredis');
const messageController = require('./controllers/messageController');

const redis = new Redis();
const REDIS_CONNECTED_USERS = {}; // In-memory map for connected users

const setUpWebSocket = (server) => {
  const wss = new WebSocket.Server({ server });

  wss.on('connection', (ws, req) => {
    const userId = req.headers['user-id'];
    if (!userId) {
      ws.send(JSON.stringify({ error: 'User ID required!' }));
      ws.close();
      return;
    }

    // Store WebSocket in memory
    REDIS_CONNECTED_USERS[userId] = ws;

    console.log(`User ${userId} connected`);

    ws.on('message', async (data) => {
      try {
        const { type, receiverId, messageContent, media } = JSON.parse(data);

        if (type === 'sendMessage') {
          if (!receiverId || !messageContent) {
            ws.send(
              JSON.stringify({
                error: 'Receiver ID and message content are required!',
              })
            );
            return;
          }

          // Save the message
          const message = await messageController.saveMessage(
            userId,
            receiverId,
            messageContent,
            media
          );

          // Check if receiver is online
          const receiverSocket = REDIS_CONNECTED_USERS[receiverId];
          if (receiverSocket) {
            receiverSocket.send(
              JSON.stringify({
                senderId: userId,
                messageContent,
                media,
                timestamp: message.createdAt,
              })
            );
          } else {
            // Queue message for offline user
            await redis.lpush(
              `user:${receiverId}:messageQueue`,
              JSON.stringify({
                senderId: userId,
                messageContent,
                media,
                timestamp: new Date(),
              })
            );
          }
        }
      } catch (err) {
        console.error('Error handling WebSocket message:', err);
        ws.send(JSON.stringify({ error: 'Internal server error' }));
      }
    });

    ws.on('close', () => {
      console.log(`User ${userId} disconnected`);
      delete REDIS_CONNECTED_USERS[userId];
    });
  });

  console.log('WebSocket server setup complete');
};

// Helper: Deliver queued messages
const deliverQueuedMessages = async (userId) => {
  const queuedMessages = await redis.lrange(
    `user:${userId}:messageQueue`,
    0,
    -1
  );
  const userSocket = REDIS_CONNECTED_USERS[userId];

  if (userSocket && queuedMessages.length > 0) {
    queuedMessages.forEach((msg) => {
      const parsedMsg = JSON.parse(msg);
      userSocket.send(JSON.stringify(parsedMsg));
    });

    // Clear queue
    await redis.del(`user:${userId}:messageQueue`);
  }
};

module.exports = setUpWebSocket;
