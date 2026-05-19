const crypto = require('crypto');
const jwtSecret = crypto.randomBytes(32).toString('hex');

function generateToken(user) {
  const payload = JSON.stringify({ id: user.id, username: user.username, role: user.role });
  const base64 = Buffer.from(payload).toString('base64');
  const exp = Date.now() + 86400000;
  return base64 + '.' + exp;
}

function verifyToken(token) {
  try {
    const [payload, exp] = token.split('.');
    if (Date.now() > parseInt(exp)) return null;
    return JSON.parse(Buffer.from(payload, 'base64').toString());
  } catch { return null; }
}

function authenticate(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ success: false, error: 'Unauthorized' });
  const user = verifyToken(token);
  if (!user) return res.status(401).json({ success: false, error: 'Invalid or expired token' });
  req.user = user;
  next();
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ success: false, error: 'Unauthorized' });
    if (roles.length && !roles.includes(req.user.role)) return res.status(403).json({ success: false, error: 'Forbidden' });
    next();
  };
}

module.exports = { authenticate, authorize, generateToken, verifyToken };
