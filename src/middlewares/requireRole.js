function authorizationError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

export function requireRole(...allowedRoles) {
  return function authorizeRole(req, res, next) {
    if (!req.user) {
      return next(authorizationError(401, "Authentication required"));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(authorizationError(403, "You do not have permission to access this resource"));
    }

    next();
  };
}