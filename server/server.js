import 'dotenv/config';
import http from 'node:http';
import mongoose from 'mongoose';
import { Server as SocketIOServer } from 'socket.io';
import { createApp } from './app.js';
import { registerMatchSocketHandlers } from './sockets/matchSocket.js';

async function connectDatabase() {
  if (process.env.USE_MEMORY_DB === 'true') {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    const uri = mongod.getUri();
    await mongoose.connect(uri);
    console.log('Connected to in-memory MongoDB for local development');
    return;
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is required when USE_MEMORY_DB is not true.');
  }
  await mongoose.connect(uri);
  console.log('Connected to MongoDB');
}

async function start() {
  await connectDatabase();

  const app = createApp();
  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
      credentials: true,
    },
  });

  app.set('io', io);
  registerMatchSocketHandlers(io);

  const port = Number(process.env.PORT) || 5000;
  httpServer.listen(port, () => {
    console.log(`CricScore server listening on http://localhost:${port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
