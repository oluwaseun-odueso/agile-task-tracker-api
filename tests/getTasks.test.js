// tests/getTasks.test.js
// Unit tests for the getTasks Lambda handler.

const { handler } = require("../src/handlers/getTasks");

jest.mock("../src/utils/dynamodb", () => ({
  docClient: { send: jest.fn() },
  TABLE_NAME: "TestTasksTable",
}));

const { docClient } = require("../src/utils/dynamodb");

// Sample task data to use in tests
const sampleTasks = [
  {
    taskId: "uuid-1",
    title: "Write tests",
    status: "TODO",
    priority: "HIGH",
    assignee: "Alice",
    createdAt: "2026-04-01T10:00:00Z",
    updatedAt: "2026-04-01T10:00:00Z",
  },
  {
    taskId: "uuid-2",
    title: "Deploy to production",
    status: "IN_PROGRESS",
    priority: "HIGH",
    assignee: "Bob",
    createdAt: "2026-04-02T10:00:00Z",
    updatedAt: "2026-04-02T10:00:00Z",
  },
  {
    taskId: "uuid-3",
    title: "Update docs",
    status: "DONE",
    priority: "LOW",
    assignee: "Alice",
    createdAt: "2026-04-03T10:00:00Z",
    updatedAt: "2026-04-03T10:00:00Z",
  },
];

// Helper to build a fake API Gateway event with optional query string parameters
const buildEvent = (queryStringParameters = null) => ({
  body: null,
  pathParameters: null,
  queryStringParameters,
});

describe("getTasks handler", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Default: DynamoDB returns all sample tasks
    docClient.send.mockResolvedValue({ Items: sampleTasks });
  });

  // --- Happy path tests ---

  test("returns all tasks with 200 when no filters are provided", async () => {
    const response = await handler(buildEvent());
    const body = JSON.parse(response.body);

    expect(response.statusCode).toBe(200);
    expect(body.tasks).toHaveLength(3);
    expect(body.count).toBe(3);
  });

  test("returns tasks sorted by createdAt descending (newest first)", async () => {
    const response = await handler(buildEvent());
    const body = JSON.parse(response.body);

    // Most recently created task should be first
    expect(body.tasks[0].taskId).toBe("uuid-3");
    expect(body.tasks[2].taskId).toBe("uuid-1");
  });

  test("returns an empty array with count 0 when no tasks exist", async () => {
    docClient.send.mockResolvedValue({ Items: [] });

    const response = await handler(buildEvent());
    const body = JSON.parse(response.body);

    expect(response.statusCode).toBe(200);
    expect(body.tasks).toHaveLength(0);
    expect(body.count).toBe(0);
  });

  test("includes applied filters in the response", async () => {
    const response = await handler(buildEvent({ status: "TODO" }));
    const body = JSON.parse(response.body);

    expect(body.filters.status).toBe("TODO");
  });

  // --- Filter validation tests ---

  test("returns 400 when an invalid status filter is provided", async () => {
    const response = await handler(buildEvent({ status: "INVALID" }));

    expect(response.statusCode).toBe(400);
    expect(docClient.send).not.toHaveBeenCalled();
  });

  test("returns 400 when an invalid priority filter is provided", async () => {
    const response = await handler(buildEvent({ priority: "CRITICAL" }));

    expect(response.statusCode).toBe(400);
    expect(docClient.send).not.toHaveBeenCalled();
  });

  test("accepts valid status filter without error", async () => {
    const response = await handler(buildEvent({ status: "IN_PROGRESS" }));

    expect(response.statusCode).toBe(200);
    expect(docClient.send).toHaveBeenCalledTimes(1);
  });

  test("accepts combined valid filters without error", async () => {
    const response = await handler(buildEvent({ status: "TODO", priority: "HIGH", assignee: "Alice" }));

    expect(response.statusCode).toBe(200);
    expect(docClient.send).toHaveBeenCalledTimes(1);
  });

  // --- Error handling tests ---

  test("returns 500 when DynamoDB throws an error", async () => {
    docClient.send.mockRejectedValue(new Error("DynamoDB unavailable"));

    const response = await handler(buildEvent());

    expect(response.statusCode).toBe(500);
  });
});
