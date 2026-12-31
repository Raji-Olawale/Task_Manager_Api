import { body, validationResult } from "express-validator";

function rejectUnexpectedFields(req, res, next) {
  const allowedFields = new Set(["email", "password"]);
  const unexpectedFields = Object.keys(req.body ?? {}).filter((field) => !allowedFields.has(field));

  if (unexpectedFields.length > 0) {
    const error = new Error("Only email and password are allowed");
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

export const registrationValidator = [
  rejectUnexpectedFields,
  body("email")
    .isString().withMessage("Email must be a string")
    .bail()
    .trim()
    .isEmail().withMessage("A valid email is required"),
  body("password")
    .isString().withMessage("Password must be a string")
    .bail()
    .isLength({ min: 8 }).withMessage("Password must be at least 8 characters"),
  returnValidationErrors,
];