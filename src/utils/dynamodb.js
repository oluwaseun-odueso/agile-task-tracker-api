// src/utils/dynamodb.js
// Shared DynamoDB client used across all Lambda handlers.
// Centralising the client here means we only configure it once,
// and every handler benefits from connection reuse across warm Lambda invocations.

const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient } = require("@aws-sdk/lib-dynamodb");

// The DynamoDBClient reads the region from the Lambda execution environment automatically.
// When running locally or in tests, AWS_REGION can be set manually.
const client = new DynamoDBClient({
  region: process.env.AWS_REGION || "eu-west-1",
});

// DynamoDBDocumentClient is a higher-level abstraction that automatically
// marshals/unmarshals JavaScript objects to/from DynamoDB's native format.
// Without this, we'd have to write { "S": "value" } for every string — not ideal.
const docClient = DynamoDBDocumentClient.from(client, {
  marshallOptions: {
    // Automatically remove undefined values from objects before writing to DynamoDB
    removeUndefinedValues: true,
  },
});

// The DynamoDB table name is injected via environment variable.
// This is set in the SAM template, making it easy to switch between
// dev, staging, and production tables without changing code.
const TABLE_NAME = process.env.TASKS_TABLE || "TasksTable";

module.exports = { docClient, TABLE_NAME };
