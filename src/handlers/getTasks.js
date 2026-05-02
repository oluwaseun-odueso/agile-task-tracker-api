// src/handlers/getTasks.js
// Lambda handler for GET /tasks
// Retrieves all tasks from DynamoDB, with optional filtering by status or assignee.

const { ScanCommand } = require("@aws-sdk/lib-dynamodb");
const { docClient, TABLE_NAME } = require("../utils/dynamodb");
const { ok, badRequest, internalError } = require("../utils/response");

const VALID_STATUSES = ["TODO", "IN_PROGRESS", "DONE"];
const VALID_PRIORITIES = ["LOW", "MEDIUM", "HIGH"];

/**
 * GET /tasks
 *
 * Optional query string parameters for filtering:
 * - status    e.g. GET /tasks?status=IN_PROGRESS
 * - priority  e.g. GET /tasks?priority=HIGH
 * - assignee  e.g. GET /tasks?assignee=Jane
 *
 * These can be combined: GET /tasks?status=TODO&priority=HIGH
 *
 * Response: 200 OK with an array of task objects and a count
 */
exports.handler = async (event) => {
  try {
    // Extract optional query string filters — all are optional
    const { status, priority, assignee } = event.queryStringParameters || {};

    // Validate filter values if provided — return 400 for invalid values
    if (status && !VALID_STATUSES.includes(status)) {
      return badRequest(`status filter must be one of: ${VALID_STATUSES.join(", ")}`);
    }
    if (priority && !VALID_PRIORITIES.includes(priority)) {
      return badRequest(`priority filter must be one of: ${VALID_PRIORITIES.join(", ")}`);
    }

    // Build a DynamoDB FilterExpression dynamically based on which filters were provided.
    // We use ExpressionAttributeNames to avoid conflicts with DynamoDB reserved words,
    // and ExpressionAttributeValues to safely inject user-provided values.
    const filterParts = [];
    const expressionAttributeNames = {};
    const expressionAttributeValues = {};

    if (status) {
      filterParts.push("#status = :status");
      expressionAttributeNames["#status"] = "status"; // 'status' is a reserved word in DynamoDB
      expressionAttributeValues[":status"] = status;
    }

    if (priority) {
      filterParts.push("#priority = :priority");
      expressionAttributeNames["#priority"] = "priority";
      expressionAttributeValues[":priority"] = priority;
    }

    if (assignee) {
      filterParts.push("#assignee = :assignee");
      expressionAttributeNames["#assignee"] = "assignee";
      expressionAttributeValues[":assignee"] = assignee;
    }

    // Build the ScanCommand params — only include filter fields if at least one filter was provided
    const scanParams = {
      TableName: TABLE_NAME,
      ...(filterParts.length > 0 && {
        FilterExpression: filterParts.join(" AND "),
        ExpressionAttributeNames: expressionAttributeNames,
        ExpressionAttributeValues: expressionAttributeValues,
      }),
    };

    // NOTE: Scan reads every item in the table and then filters.
    // For small to medium datasets this is fine. For very large tables,
    // a GSI (Global Secondary Index) with a Query would be more efficient.
    const result = await docClient.send(new ScanCommand(scanParams));

    // Sort tasks by creation date, newest first — useful for a sprint board view
    const tasks = (result.Items || []).sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    console.log(`Retrieved ${tasks.length} tasks`);

    return ok({
      count: tasks.length,
      filters: { status, priority, assignee },
      tasks,
    });

  } catch (error) {
    console.error("Error retrieving tasks:", error);
    return internalError("Failed to retrieve tasks");
  }
};
