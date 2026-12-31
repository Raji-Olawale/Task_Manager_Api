import { body, validationResult } from "express-validator";

const statuses = ["Pending", "In Progress", "Completed", "Cancelled"];
const priorities = ["Low", "Medium", "High", "Urgent"];

function rejectUnexpectedFields(req, res, next) {
  const allowed = new Set(["title", "description", "category", "project", "status", "priority", "dueDate"]);
  const unexpectedFields = Object.keys(req.body ?? {}).filter((field) => !allowed.has(field));
  if (unexpectedFields.length > 0) {
    const error = new Error("Task contains unsupported fields");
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

export const createTaskValidator = [
  rejectUnexpectedFields,
  body("title").isString().withMessage("Title must be a string").bail()
    .trim().isLength({ min: 2, max: 120 }).withMessage("Title must be between 2 and 120 characters"),
  body("description").optional().isString().withMessage("Description must be a string").bail()
    .trim().isLength({ max: 2000 }).withMessage("Description must be 2000 characters or fewer"),
  body("category").isString().withMessage("Category is required").bail().trim().notEmpty().withMessage("Category is required"),
  body("project").isString().withMessage("Project is required").bail().trim().notEmpty().withMessage("Project is required"),
  body("status").optional().isIn(statuses).withMessage("Status is invalid"),
  body("priority").optional().isIn(priorities).withMessage("Priority is invalid"),
  body("dueDate").optional({ nullable: true }).isISO8601().withMessage("Due date must be a valid ISO 8601 date"),
  returnValidationErrors,
];

export const updateTaskValidator = [
  rejectUnexpectedFields,
  body("title").optional().isString().withMessage("Title must be a string").bail()
    .trim().isLength({ min: 2, max: 120 }).withMessage("Title must be between 2 and 120 characters"),
  body("description").optional().isString().withMessage("Description must be a string").bail()
    .trim().isLength({ max: 2000 }).withMessage("Description must be 2000 characters or fewer"),
  body("category").optional().isString().withMessage("Category must be a string").bail().trim().notEmpty(),
  body("project").optional().isString().withMessage("Project must be a string").bail().trim().notEmpty(),
  body("status").optional().isIn(statuses).withMessage("Status is invalid"),
  body("priority").optional().isIn(priorities).withMessage("Priority is invalid"),
  body("dueDate").optional({ nullable: true }).isISO8601().withMessage("Due date must be a valid ISO 8601 date"),
  returnValidationErrors,
];

export const assignmentValidator = [
  (req, res, next) => {
    const unexpectedFields = Object.keys(req.body ?? {}).filter((field) => field !== "assigneeId");
    if (unexpectedFields.length > 0) {
      const error = new Error("Only assigneeId is allowed");
      error.statusCode = 400;
      return next(error);
    }
    next();
  },
  body("assigneeId")
    .isString().withMessage("Assignee ID must be a string")
    .bail()
    .trim()
    .notEmpty().withMessage("Assignee ID is required"),
  returnValidationErrors,
];
