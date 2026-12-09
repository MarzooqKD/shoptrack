// middleware/auth.js – lets a request through only if it carries a valid login token

const jwt = require('jsonwebtoken');

function requireAuth(req, res, next) {
  // The header looks like: "Bearer eyJhbGciOi..."
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Please log in to continue' });
  }

  try {
    // Check the signature and expiry date. Throws an error if either is wrong.
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    // Remember who this is, so the route can use it
    req.userId = payload.userId;

    // Let the request continue to the route
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Your session is invalid or has expired. Please log in again' });
  }
}

module.exports = requireAuth;