// Vercel serverless entry point. It wraps the Express app (compiled to server/dist by the build step)
// so the whole API runs as one function under /api/*, next to the static React app.
const app = require('../server/dist/app').default;
const { prepareDatabase } = require('../server/dist/db/bootstrap');

module.exports = async (req, res) => {
  try {
    // Connects to PostgreSQL, applies pending migrations and (only when ADMIN_PASSWORD is set on an
    // empty database) loads the sample curriculum. Runs once per warm instance; later calls are instant.
    await prepareDatabase();
  } catch (err) {
    console.error('[EduMind API] Database is not ready:', err && err.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(
      JSON.stringify({ success: false, message: 'The service is temporarily unavailable. Please try again shortly.' })
    );
  }

  return app(req, res);
};
