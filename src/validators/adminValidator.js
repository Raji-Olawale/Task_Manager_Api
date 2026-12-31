const queryRules = {
  users: {
    allowed: ["role", "active", "search", "page", "pageSize"],
    enums: { role: ["user", "admin"], active: ["true", "false"] },
  },
  tasks: {
    allowed: ["status", "priority", "userId", "page", "pageSize"],
    enums: {
      status: ["Pending", "In Progress", "Completed", "Cancelled"],
      priority: ["Low", "Medium", "High", "Urgent"],
    },
  },
};

export function adminQueryValidator(kind) {
  return function validateAdminQuery(req, res, next) {
    const rules = queryRules[kind];
    const unexpected = Object.keys(req.query).filter((key) => !rules.allowed.includes(key));
    if (unexpected.length > 0) {
      const error = new Error("Unsupported query parameter");
      error.statusCode = 400;
      return next(error);
    }

    for (const [field, values] of Object.entries(rules.enums)) {
      if (req.query[field] !== undefined && !values.includes(req.query[field])) {
        const error = new Error(`${field} filter is invalid`);
        error.statusCode = 400;
        return next(error);
      }
    }

    for (const field of ["page", "pageSize"]) {
      if (req.query[field] !== undefined
        && (!/^\d+$/.test(req.query[field]) || Number(req.query[field]) < 1)) {
        const error = new Error(`${field} must be a positive whole number`);
        error.statusCode = 400;
        return next(error);
      }
    }

    next();
  };
}

export function adminActiveValidator(req, res, next) {
  const keys = Object.keys(req.body ?? {});
  if (keys.length !== 1 || keys[0] !== "isActive" || typeof req.body.isActive !== "boolean") {
    const error = new Error("Only a boolean isActive value is allowed");
    error.statusCode = 400;
    return next(error);
  }
  next();
}
