// src/handlers/deleteTask.js
// Lambda handler for DELETE /tasks/{id}
// Permanently removes a task from DynamoDB by its taskId.

const { DeleteCommand, GetCommand } = require("@aws-sdk/lib-dynamodb");
const { docClient, TABLE_NAME } = require("../utils/dynamodb");
const { ok, badRequest, notFound, internalError } = require("../utils/response");

/**
 * DELETE /tasks/{id}
 *
 * Path parameter:
 * - id: the taskId of the task to delete
 *
 * Response:
 * - 200 OK with a confirmation message and the deleted task's details
 * - 404 Not Found if no task exists with that ID
 */
exports.handler = async (event) => {
  try {
    const { id } = event.pathParameters || {};

    if (!id || id.trim() === "") {
      return badRequest("Task ID is required");
    }

    // Check the task exists before deleting.
    // DynamoDB's DeleteCommand succeeds silently even if the item doesn't exist,
    // so we perform a GetCommand first to give the client a proper 404 if needed.
    const existing = await docClient.send(
      new GetCommand({ TableName: TABLE_NAME, Key: { taskId: id } })
    );

    if (!existing.Item) {
      return notFound(`Task with ID '${id}' not found`);
    }

    // Delete the item from DynamoDB
    await docClient.send(
      new DeleteCommand({
        TableName: TABLE_NAME,
        Key: { taskId: id },
      })
    );

    console.log(`Task deleted: ${id}`);

    // Return a confirmation with key details of the deleted task
    // so the client knows exactly what was removed
    return ok({
      message: `Task '${existing.Item.title}' has been deleted successfully`,
      deletedTask: {
        taskId: existing.Item.taskId,
        title: existing.Item.title,
        status: existing.Item.status,
      },
    });

  } catch (error) {
    console.error("Error deleting task:", error);
    return internalError("Failed to delete task");
  }
};
