import app from './app';

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🚀 Chunked Audio Upload API running on port ${PORT}`);
  console.log(`📡 Health check: http://localhost:${PORT}/health`);
  console.log(`\nAvailable endpoints:`);
  console.log(`  POST   /start         - Create upload session`);
  console.log(`  POST   /part          - Upload chunk`);
  console.log(`  GET    /status/:id    - Get upload status`);
  console.log(`  POST   /complete      - Complete upload`);
});
