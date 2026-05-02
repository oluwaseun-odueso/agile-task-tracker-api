// src/handlers/getTask.js
// Lambda handler for GET /tasks/{id}
// Retrieves a single task by its taskId from DynamoDB.

const { GetCommand } = require("@aws-sdk/lib-dynamodb");
const { docClient, TABLE_NAME } = require("../utils/dynamodb");
const { ok, badRequest, notFound, internalError } = require("../utils/response");

/**
 * GET /tasks/{id}
 *
 * Path parameter:
 * - id: the taskId of the task to retrieve (UUID)
 *
 * Response:
 * - 200 OK with the task object if found
 * - 404 Not Found if no task exists with that ID
 */
exports.handler = async (event) => {
  try {
    // API Gateway extracts path parameters — {id} maps to event.pathParameters.id
    const { id } = event.pathParameters || {};

    if (!id || id.trim() === "") {
      return badRequest("Task ID is required");
    }

    // GetCommand performs a direct key lookup — much faster than a Scan
    // because DynamoDB goes straight to the item via its partition key
    const result = await docClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { taskId: id },
      })
    );

    // DynamoDB returns an empty Item if the key doesn't exist — handle that as 404
    if (!result.Item) {
      return notFound(`Task with ID '${id}' not found`);
    }

    console.log(`Retrieved task: ${id}`);
    return ok(result.Item);

  } catch (error) {
    console.error("Error retrieving task:", error);
    return internalError("Failed to retrieve task");
  }
};
