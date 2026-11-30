import jwt from "jsonwebtoken";

export default function authorise(roles) {
  return async function (req, res, next) {
    const token = req.cookies?.token;
    if (!token) {
      return res.status(401).json({ error: "Authentication is required." });
    }

    let user;
    try {
      const claims = await jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ["HS256"],
        issuer: "local-loop",
        audience: "local-loop-api"
      });
      if (
        typeof claims !== "object"
        || claims === null
        || !Number.isSafeInteger(claims.userID)
        || claims.userID < 1
        || typeof claims.role !== "string"
      ) {
        return res.status(401).json({ error: "The authentication token is invalid." });
      }
      user = { userID: claims.userID, role: claims.role };
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) {
        return res.status(401).json({ error: "The authentication token is invalid or expired." });
      }
      throw error;
    }

    if (!roles.includes(user.role)) {
      return res.status(403).json({ error: "This account is not permitted to access this resource." });
    }

    req.user = user;
    return next();
  };
}

export const requireAuthenticated = authorise(["user", "admin"]);
