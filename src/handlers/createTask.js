// src/handlers/createTask.js
// Lambda handler for POST /tasks
// Creates a new task and stores it in DynamoDB.

const { PutCommand } = require("@aws-sdk/lib-dynamodb");
const { v4: uuidv4 } = require("uuid");
const { docClient, TABLE_NAME } = require("../utils/dynamodb");
const { created, badRequest, internalError } = require("../utils/response");

// Valid values for task fields — enforced on creation
const VALID_STATUSES = ["TODO", "IN_PROGRESS", "DONE"];
const VALID_PRIORITIES = ["LOW", "MEDIUM", "HIGH"];

/**
 * Validates the incoming request body for task creation.
 * Returns an error message string if invalid, or null if valid.
 */
const validate = (body) => {
  if (!body.title || typeof body.title !== "string" || body.title.trim() === "") {
    return "title is required and must be a non-empty string";
  }
  if (body.status && !VALID_STATUSES.includes(body.status)) {
    return `status must be one of: ${VALID_STATUSES.join(", ")}`;
  }
  if (body.priority && !VALID_PRIORITIES.includes(body.priority)) {
    return `priority must be one of: ${VALID_PRIORITIES.join(", ")}`;
  }
  return null;
};

/**
 * POST /tasks
 *
 * Request body:
 * {
 *   "title": "Set up CI/CD pipeline",        (required)
 *   "description": "Configure CodePipeline", (optional)
 *   "status": "TODO",                        (optional, defaults to TODO)
 *   "priority": "HIGH",                      (optional, defaults to MEDIUM)
 *   "assignee": "Jane"                       (optional)
 * }
 *
 * Response: 201 Created with the full task object
 */
exports.handler = async (event) => {
  try {
    // API Gateway passes the request body as a JSON string — parse it first
    let body;
    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return badRequest("Request body must be valid JSON");
    }

    // Validate required and optional fields
    const validationError = validate(body);
    if (validationError) {
      return badRequest(validationError);
    }

    const now = new Date().toISOString();

    // Build the task object with defaults applied for optional fields
    const task = {
      taskId: uuidv4(),                              // Unique ID generated server-side
      title: body.title.trim(),
      description: body.description?.trim() || "",
      status: body.status || "TODO",                 // Default status for new tasks
      priority: body.priority || "MEDIUM",           // Default priority
      assignee: body.assignee?.trim() || "Unassigned",
      createdAt: now,
      updatedAt: now,
    };

    // Write the task to DynamoDB using PutCommand
    // PutCommand creates or fully replaces an item — safe here since taskId is always new
    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: task,
        // ConditionExpression ensures we never accidentally overwrite an existing task
        // with the same ID (astronomically unlikely with UUID v4, but good practice)
        ConditionExpression: "attribute_not_exists(taskId)",
      })
    );

    console.log(`Task created: ${task.taskId}`);
    return created(task);

  } catch (error) {
    console.error("Error creating task:", error);
    return internalError("Failed to create task");
  }
};
