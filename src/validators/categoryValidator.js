import { body, validationResult } from "express-validator";

function rejectUnexpectedFields(req, res, next) {
  const unexpectedFields = Object.keys(req.body ?? {}).filter((field) => field !== "name");
  if (unexpectedFields.length > 0) {
    const error = new Error("Only name is allowed");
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

export const categoryValidator = [
  rejectUnexpectedFields,
  body("name")
    .isString().withMessage("Category name must be a string")
    .bail()
    .trim()
    .isLength({ min: 2, max: 50 }).withMessage("Category name must be between 2 and 50 characters"),
  returnValidationErrors,
];