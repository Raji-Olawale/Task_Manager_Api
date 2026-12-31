import { body, validationResult } from "express-validator";

function rejectUnexpectedFields(req, res, next) {
  const allowedFields = new Set(["currentPassword", "newPassword"]);
  const unexpectedFields = Object.keys(req.body ?? {}).filter((field) => !allowedFields.has(field));

  if (unexpectedFields.length > 0) {
    const error = new Error("Only currentPassword and newPassword are allowed");
    error.statusCode = 400;
    return next(error);
  }

  next();
}

function returnValidationErrors(req, res, next) {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    const error = new Error(errors.array()[0].msg);
    error.statusCode = 400;
    return next(error);
  }

  next();
}

export const passwordChangeValidator = [
  rejectUnexpectedFields,
  body("currentPassword")
    .isString().withMessage("Current password is required")
    .bail()
    .notEmpty().withMessage("Current password is required"),
  body("newPassword")
    .isString().withMessage("New password must be a string")
    .bail()
    .isLength({ min: 8 }).withMessage("New password must be at least 8 characters"),
  returnValidationErrors,
];