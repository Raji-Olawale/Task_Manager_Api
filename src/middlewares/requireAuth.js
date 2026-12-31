import jwt from "jsonwebtoken";
import User from "../models/User.js";

function authenticationError() {
  const error = new Error("Authentication required");
  error.statusCode = 401;
  return error;
}

export function createRequireAuth({ UserModel = User, jwtSecret } = {}) {
  return async function requireAuth(req, res, next) {
    const authorization = req.get("authorization") ?? "";
    const [scheme, token] = authorization.split(" ");

    if (scheme !== "Bearer" || !token) {
      return next(authenticationError());
    }

    const secret = jwtSecret ?? process.env.JWT_SECRET;
    if (!secret) {
      return next(new Error("JWT_SECRET is not configured"));
    }

    let claims;
    try {
      claims = jwt.verify(token, secret, { issuer: "task-manager-api" });
    } catch {
      return next(authenticationError());
    }

    if (typeof claims === "string" || !claims.sub) {
      return next(authenticationError());
    }

    try {
      const user = await UserModel.findById(claims.sub).select("_id email role isActive displayName tokenVersion");
      if (!user || !user.isActive || (claims.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
        return next(authenticationError());
      }

      req.user = {
        id: user._id.toString(),
        email: user.email,
        role: user.role,
        displayName: user.displayName,
      };
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const requireAuth = createRequireAuth();