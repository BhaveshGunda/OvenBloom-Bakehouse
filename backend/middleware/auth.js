const jwt = require("jsonwebtoken");

function auth(req, res, next) {
  const authorization = req.headers.authorization || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  const token = match && match[1].trim();
  if (!token) return res.status(401).json({ message: "Please login first" });
  if (!process.env.JWT_SECRET) return next(new Error("JWT_SECRET is not configured"));

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!payload.id || !payload.role) {
      return res.status(401).json({ message: "Invalid token" });
    }
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ message: "Admin access only" });
  }
  next();
}

function customerOnly(req, res, next) {
  if (!req.user || req.user.role !== "customer") {
    return res.status(403).json({ message: "Customer access only" });
  }
  next();
}

module.exports = { auth, adminOnly, customerOnly };
