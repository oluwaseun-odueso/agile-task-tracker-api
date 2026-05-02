// tests/createTask.test.js
// Unit tests for the createTask Lambda handler.
// We mock the DynamoDB client so tests run without any AWS infrastructure.

const { handler } = require("../src/handlers/createTask");

// Mock the entire DynamoDB utility module — we don't want real AWS calls in tests
jest.mock("../src/utils/dynamodb", () => ({
  docClient: { send: jest.fn() },
  TABLE_NAME: "TestTasksTable",
}));

const { docClient } = require("../src/utils/dynamodb");

// Helper to build a fake API Gateway event — mirrors what API Gateway actually sends
const buildEvent = (body) => ({
  body: JSON.stringify(body),
  pathParameters: null,
  queryStringParameters: null,
});

describe("createTask handler", () => {
  // Reset mocks before each test to prevent state leaking between tests
  beforeEach(() => {
    jest.clearAllMocks();
    // Default: DynamoDB succeeds
    docClient.send.mockResolvedValue({});
  });

  // --- Happy path tests ---

  test("creates a task with all fields provided and returns 201", async () => {
    const event = buildEvent({
      title: "Set up CI/CD pipeline",
      description: "Configure CodePipeline for auto-deployment",
      status: "TODO",
      priority: "HIGH",
      assignee: "Jane",
    });

    const response = await handler(event);
    const body = JSON.parse(response.body);

    expect(response.statusCode).toBe(201);
    expect(body.taskId).toBeDefined();           // UUID was generated
    expect(body.title).toBe("Set up CI/CD pipeline");
    expect(body.status).toBe("TODO");
    expect(body.priority).toBe("HIGH");
    expect(body.assignee).toBe("Jane");
    expect(body.createdAt).toBeDefined();
    expect(body.updatedAt).toBeDefined();
    expect(docClient.send).toHaveBeenCalledTimes(1); // DynamoDB was called once
  });

  test("creates a task with only title and applies correct defaults", async () => {
    const event = buildEvent({ title: "Write unit tests" });

    const response = await handler(event);
    const body = JSON.parse(response.body);

    expect(response.statusCode).toBe(201);
    expect(body.title).toBe("Write unit tests");
    expect(body.status).toBe("TODO");           // Default status
    expect(body.priority).toBe("MEDIUM");        // Default priority
    expect(body.assignee).toBe("Unassigned");    // Default assignee
    expect(body.description).toBe("");           // Default description
  });

  test("trims whitespace from string fields", async () => {
    const event = buildEvent({ title: "  Fix login bug  ", assignee: "  Bob  " });

    const response = await handler(event);
    const body = JSON.parse(response.body);

    expect(response.statusCode).toBe(201);
    expect(body.title).toBe("Fix login bug");
    expect(body.assignee).toBe("Bob");
  });

  // --- Validation failure tests ---

  test("returns 400 when title is missing", async () => {
    const event = buildEvent({ priority: "HIGH" });

    const response = await handler(event);
    const body = JSON.parse(response.body);

    expect(response.statusCode).toBe(400);
    expect(body.message).toMatch(/title/i);
    expect(docClient.send).not.toHaveBeenCalled(); // DynamoDB should NOT be called
  });

  test("returns 400 when title is an empty string", async () => {
    const event = buildEvent({ title: "   " });

    const response = await handler(event);

    expect(response.statusCode).toBe(400);
    expect(docClient.send).not.toHaveBeenCalled();
  });

  test("returns 400 when status is an invalid value", async () => {
    const event = buildEvent({ title: "My task", status: "INVALID_STATUS" });

    const response = await handler(event);
    const body = JSON.parse(response.body);

    expect(response.statusCode).toBe(400);
    expect(body.message).toMatch(/status/i);
  });

  test("returns 400 when priority is an invalid value", async () => {
    const event = buildEvent({ title: "My task", priority: "URGENT" });

    const response = await handler(event);

    expect(response.statusCode).toBe(400);
  });

  test("returns 400 when body is not valid JSON", async () => {
    const response = await handler({ body: "not-json", pathParameters: null });

    expect(response.statusCode).toBe(400);
    expect(docClient.send).not.toHaveBeenCalled();
  });

  // --- Error handling tests ---

  test("returns 500 when DynamoDB throws an error", async () => {
    docClient.send.mockRejectedValue(new Error("DynamoDB connection error"));

    const event = buildEvent({ title: "Valid task" });
    const response = await handler(event);

    expect(response.statusCode).toBe(500);
  });

  // --- Response shape tests ---

  test("response includes correct Content-Type header", async () => {
    const event = buildEvent({ title: "Test task" });
    const response = await handler(event);

    expect(response.headers["Content-Type"]).toBe("application/json");
  });

  test("response includes CORS headers", async () => {
    const event = buildEvent({ title: "Test task" });
    const response = await handler(event);

    expect(response.headers["Access-Control-Allow-Origin"]).toBe("*");
  });
});
