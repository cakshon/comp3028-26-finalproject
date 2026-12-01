import jwt from "jsonwebtoken";

export default function authorise(roles) {
  return async function (req, res, next) {
    const token = req.cookies?.token;
    if (!token) {
      return res.status(401).json({ error: "Authentication is required." });
    }

    let principal;
    try {
      const claims = await jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ["HS256"],
        issuer: "local-loop",
        audience: "local-loop-api"
      });
      if (typeof claims !== "object" || claims === null) {
        return res.status(401).json({ error: "The authentication token is invalid." });
      }

      const validUser = (
        Number.isSafeInteger(claims.userID)
        && claims.userID > 0
        && ["user", "admin"].includes(claims.role)
        && claims.organisationID === undefined
      );
      const validOrganisation = (
        Number.isSafeInteger(claims.organisationID)
        && claims.organisationID > 0
        && claims.role === "organisation"
        && claims.userID === undefined
      );
      if (!validUser && !validOrganisation) {
        return res.status(401).json({ error: "The authentication token is invalid." });
      }

      principal = validOrganisation
        ? { organisationID: claims.organisationID, role: claims.role }
        : { userID: claims.userID, role: claims.role };
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) {
        return res.status(401).json({ error: "The authentication token is invalid or expired." });
      }
      throw error;
    }

    if (!roles.includes(principal.role)) {
      return res.status(403).json({ error: "This account is not permitted to access this resource." });
    }

    req.user = principal;
    return next();
  };
}

export const requireAuthenticated = authorise(["user", "admin"]);
export const requireAnyAuthenticated = authorise(["user", "admin", "organisation"]);
