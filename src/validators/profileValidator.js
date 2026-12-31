import { body, validationResult } from "express-validator";

function rejectUnexpectedFields(req, res, next) {
  const allowedFields = new Set(["displayName"]);
  const unexpectedFields = Object.keys(req.body ?? {}).filter((field) => !allowedFields.has(field));

  if (unexpectedFields.length > 0) {
    const error = new Error("Only displayName can be updated");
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

export const profileUpdateValidator = [
  rejectUnexpectedFields,
  body("displayName")
    .isString().withMessage("Display name must be a string")
    .bail()
    .trim()
    .isLength({ min: 1, max: 80 }).withMessage("Display name must be between 1 and 80 characters"),
  returnValidationErrors,
];