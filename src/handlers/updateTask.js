// src/handlers/updateTask.js
// Lambda handler for PATCH /tasks/{id}
// Partially updates an existing task — only fields provided in the request body are changed.
// This is a PATCH (partial update), not a PUT (full replacement).

const { UpdateCommand, GetCommand } = require("@aws-sdk/lib-dynamodb");
const { docClient, TABLE_NAME } = require("../utils/dynamodb");
const { ok, badRequest, notFound, internalError } = require("../utils/response");

const VALID_STATUSES = ["TODO", "IN_PROGRESS", "DONE"];
const VALID_PRIORITIES = ["LOW", "MEDIUM", "HIGH"];

// Fields the client is allowed to update — taskId and timestamps are controlled server-side
const UPDATABLE_FIELDS = ["title", "description", "status", "priority", "assignee"];

/**
 * Validates the fields provided for update.
 * Returns an error message string if invalid, or null if valid.
 */
const validate = (body) => {
  if (Object.keys(body).length === 0) {
    return "Request body must contain at least one field to update";
  }
  if (body.title !== undefined && (typeof body.title !== "string" || body.title.trim() === "")) {
    return "title must be a non-empty string";
  }
  if (body.status !== undefined && !VALID_STATUSES.includes(body.status)) {
    return `status must be one of: ${VALID_STATUSES.join(", ")}`;
  }
  if (body.priority !== undefined && !VALID_PRIORITIES.includes(body.priority)) {
    return `priority must be one of: ${VALID_PRIORITIES.join(", ")}`;
  }
  return null;
};

/**
 * PATCH /tasks/{id}
 *
 * Path parameter:
 * - id: the taskId of the task to update
 *
 * Request body (all fields optional, but at least one required):
 * {
 *   "status": "IN_PROGRESS",
 *   "assignee": "Bob",
 *   "priority": "HIGH"
 * }
 *
 * Response:
 * - 200 OK with the full updated task object
 * - 400 Bad Request if validation fails
 * - 404 Not Found if no task exists with that ID
 */
exports.handler = async (event) => {
  try {
    const { id } = event.pathParameters || {};

    if (!id || id.trim() === "") {
      return badRequest("Task ID is required");
    }

    let body;
    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return badRequest("Request body must be valid JSON");
    }

    // Strip out any fields that aren't allowed to be updated
    const updateData = {};
    for (const field of UPDATABLE_FIELDS) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    const validationError = validate(updateData);
    if (validationError) {
      return badRequest(validationError);
    }

    // Check the task exists before attempting an update
    // This gives us a clean 404 rather than silently creating a new item
    const existing = await docClient.send(
      new GetCommand({ TableName: TABLE_NAME, Key: { taskId: id } })
    );

    if (!existing.Item) {
      return notFound(`Task with ID '${id}' not found`);
    }

    // Build the DynamoDB UpdateExpression dynamically.
    // We only update fields that were actually provided — this is the key behaviour
    // that makes this a PATCH rather than a PUT.
    const updateExpressionParts = [];
    const expressionAttributeNames = {};
    const expressionAttributeValues = {};

    for (const [key, value] of Object.entries(updateData)) {
      updateExpressionParts.push(`#${key} = :${key}`);
      expressionAttributeNames[`#${key}`] = key;
      expressionAttributeValues[`:${key}`] = typeof value === "string" ? value.trim() : value;
    }

    // Always update the updatedAt timestamp when any field changes
    updateExpressionParts.push("#updatedAt = :updatedAt");
    expressionAttributeNames["#updatedAt"] = "updatedAt";
    expressionAttributeValues[":updatedAt"] = new Date().toISOString();

    const result = await docClient.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { taskId: id },
        UpdateExpression: `SET ${updateExpressionParts.join(", ")}`,
        ExpressionAttributeNames: expressionAttributeNames,
        ExpressionAttributeValues: expressionAttributeValues,
        // ReturnValues: "ALL_NEW" returns the full item after the update,
        // so we can send the complete updated task back to the client
        ReturnValues: "ALL_NEW",
      })
    );

    console.log(`Task updated: ${id}`, updateData);
    return ok(result.Attributes);

  } catch (error) {
    console.error("Error updating task:", error);
    return internalError("Failed to update task");
  }
};
