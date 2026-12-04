const jwt = require('jsonwebtoken');
const db = require('../config/db');

const JWT_SECRET = process.env.JWT_SECRET || 'devscribe_kanak_super_secret_jwt_key_2026_secure';

// Revoked JWT store for explicit server-side logout invalidation
const revokedTokens = new Set();

const revokeToken = (token) => {
  if (token) {
    revokedTokens.add(token);
  }
};

const isTokenRevoked = (token) => {
  return Boolean(token && revokedTokens.has(token));
};

/**
 * Required authentication middleware
 * Protects private routes by validating Bearer JWT token against session store & database user record.
 */
const requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. Please sign in to continue.'
    });
  }

  const token = authHeader.split(' ')[1];

  if (isTokenRevoked(token)) {
    return res.status(401).json({
      success: false,
      message: 'Session has been logged out. Please sign in again.'
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await db.findUserById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token. User no longer exists.'
      });
    }

    const { passwordHash, ...safeUser } = user;
    req.user = safeUser;
    req.token = token;
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token. Please sign in again.'
    });
  }
};

/**
 * Optional authentication middleware
 * If a valid, non-revoked token is provided, attaches user; otherwise continues as guest.
 */
const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    if (!isTokenRevoked(token)) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const user = await db.findUserById(decoded.id);
        if (user) {
          const { passwordHash, ...safeUser } = user;
          req.user = safeUser;
          req.token = token;
        }
      } catch (err) {
        // Token invalid/expired, continue as guest
      }
    }
  }

  next();
};

module.exports = {
  requireAuth,
  optionalAuth,
  revokeToken,
  isTokenRevoked
};
