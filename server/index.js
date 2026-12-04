const express = require('express');process.env
const cors = require('cors');
const mongoose = require('mongoose');

require('dotenv').config();

const app = express();

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';

// =======================================
// MIDDLEWARE
// =======================================

app.use(cors());

app.use(express.json({
  limit: '20kb'
}));

// =======================================
// API ROUTES
// =======================================

app.use(
  '/api/saves',
  require('./routes/saves')
);

app.use(
  '/api/npcs',
  require('./routes/npcs')
);

app.use(
  '/api/items',
  require('./routes/items')
);

app.use(
  '/api/conversations',
  require('./routes/conversations')
);

app.use(
  '/api/sidequests',
  require('./routes/sideQuests')
);

app.use(
  '/api/relationships',
  require('./routes/relationships')
);

app.use(
  '/api/generatedquests',
  require('./routes/generatedQuests')
);

// NEW: World exploration
app.use(
  '/api/world',
  require('./routes/world')
);

// =======================================
// HOME
// =======================================

app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to the Living Worlds API!',
    status: 'running'
  });
});

// =======================================
// HEALTH CHECK
// =======================================

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message:
      'Living Worlds backend is running!',
    database:
      mongoose.connection.readyState === 1
        ? 'connected'
        : 'disconnected',
    timestamp: new Date().toISOString()
  });
});

// =======================================
// START SERVER
// =======================================

async function startServer() {
  try {
    await mongoose.connect(
      process.env.MONGO_URI
    );

    console.log(
      'MongoDB connected successfully!'
    );

    app.listen(PORT, HOST, () => {
      console.log('=================================');
      console.log('    LIVING WORLDS BACKEND');
      console.log('=================================');
      console.log(`Server running on port ${PORT}`);
      console.log(`API: http://localhost:${PORT}`);
      console.log('=================================');
    });
  } catch (error) {
    console.error(
      'Failed to connect to MongoDB:',
      error.message
    );

    process.exit(1);
  }
}

startServer();