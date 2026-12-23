const config = require('./config/env');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const AIConfig = require('./models/AIConfig');

async function start() {
  try {
    await connectDB();
    await AIConfig.getOrCreateDefault();
    const app = createApp();
    app.listen(config.port, () => {
      console.log(`SupportAI Node server running on port ${config.port} (${config.nodeEnv})`);
    });
  } catch (err) {
    console.error('Failed to start SupportAI server:', err);
    process.exit(1);
  }
}

start();
