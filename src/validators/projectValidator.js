import { body, validationResult } from "express-validator";

function rejectUnexpectedFields(req, res, next) {
  const allowed = new Set(["name", "description"]);
  const unexpectedFields = Object.keys(req.body ?? {}).filter((field) => !allowed.has(field));
  if (unexpectedFields.length > 0) {
    const error = new Error("Only name and description are allowed");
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

export const projectValidator = [
  rejectUnexpectedFields,
  body("name")
    .isString().withMessage("Project name must be a string")
    .bail()
    .trim()
    .isLength({ min: 2, max: 80 }).withMessage("Project name must be between 2 and 80 characters"),
  body("description")
    .optional()
    .isString().withMessage("Project description must be a string")
    .bail()
    .trim()
    .isLength({ max: 500 }).withMessage("Project description must be 500 characters or fewer"),
  returnValidationErrors,
];

export const projectUpdateValidator = [
  rejectUnexpectedFields,
  body("name")
    .optional()
    .isString().withMessage("Project name must be a string")
    .bail()
    .trim()
    .isLength({ min: 2, max: 80 }).withMessage("Project name must be between 2 and 80 characters"),
  body("description")
    .optional()
    .isString().withMessage("Project description must be a string")
    .bail()
    .trim()
    .isLength({ max: 500 }).withMessage("Project description must be 500 characters or fewer"),
  returnValidationErrors,
];
