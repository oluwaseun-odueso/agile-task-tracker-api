// src/utils/response.js
// Shared HTTP response helper used across all Lambda handlers.
// API Gateway requires a specific response shape — this utility enforces
// that shape consistently so no handler has to remember the format.

/**
 * Builds a standard API Gateway HTTP response object.
 *
 * @param {number} statusCode - HTTP status code (e.g. 200, 201, 400, 404, 500)
 * @param {object|string} body - The response payload. Objects are JSON-stringified automatically.
 * @returns {object} - A valid API Gateway Lambda proxy response
 */
const buildResponse = (statusCode, body) => ({
  statusCode,
  headers: {
    "Content-Type": "application/json",
    // CORS headers — allows the API to be called from a browser-based frontend
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "OPTIONS,GET,POST,PATCH,DELETE",
  },
  body: JSON.stringify(body),
});

// --- Convenience methods for common HTTP responses ---

/** 200 OK — successful read */
const ok = (data) => buildResponse(200, data);

/** 201 Created — successful resource creation */
const created = (data) => buildResponse(201, data);

/** 400 Bad Request — client sent invalid data */
const badRequest = (message) =>
  buildResponse(400, { error: "Bad Request", message });

/** 404 Not Found — resource does not exist */
const notFound = (message = "Resource not found") =>
  buildResponse(404, { error: "Not Found", message });

/** 500 Internal Server Error — something went wrong on our side */
const internalError = (message = "An unexpected error occurred") =>
  buildResponse(500, { error: "Internal Server Error", message });

module.exports = { ok, created, badRequest, notFound, internalError };
