require('dotenv').config();
const { app, prisma } = require('./src/app');
const PORT = Number(process.env.PORT || 3000);

const server = app.listen(PORT, () => {
  console.log(`\nLab Management System V1 is running at http://localhost:${PORT}`);
  console.log('API health check: http://localhost:' + PORT + '/api/health');
  console.log('Press Ctrl+C to stop the server.\n');
});

async function shutdown() {
  console.log('\nShutting down LMS server...');
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
