// Vercel serverless entry point. It wraps the Express app (compiled to server/dist by the build step)
// so the whole API runs as one function under /api/*, next to the static React app.
const app = require('../server/dist/app').default;
const { connectDatabase } = require('../server/dist/config/db');

// Warm instances keep this promise, so the database is connected once per instance, not per request.
let connecting;

module.exports = async (req, res) => {
  try {
    connecting = connecting || connectDatabase();
    await connecting;
  } catch (err) {
    connecting = undefined; // try again on the next request
    console.error('[EduMind API] Database connection failed:', err && err.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(
      JSON.stringify({ success: false, message: 'The service is temporarily unavailable. Please try again shortly.' })
    );
  }
  return app(req, res);
};
