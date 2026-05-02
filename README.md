# Agile Task Tracker API

A fully serverless REST API that serves as the backend for an Agile project management tool, built with Node.js on AWS Lambda. Automatically deployed via a CI/CD pipeline using AWS CodePipeline and CodeBuild.

## Architecture

```
GitHub → CodePipeline → CodeBuild (test + build) → CloudFormation → Lambda + API Gateway + DynamoDB
```

### AWS Services Used

| Service | Purpose |
|---|---|
| **Lambda** | One function per endpoint (microservices pattern) |
| **API Gateway** | Exposes HTTP endpoints to the outside world |
| **DynamoDB** | NoSQL database for task storage |
| **SAM** | Infrastructure as Code — defines all resources |
| **CodePipeline** | Orchestrates the CI/CD pipeline |
| **CodeBuild** | Runs tests and builds the deployment package |
| **CloudFormation** | Provisions and manages AWS resources |
| **IAM** | Roles and permissions (principle of least privilege) |
| **CloudWatch** | Automatic logging and monitoring |

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/tasks` | Create a new task |
| `GET` | `/tasks` | Get all tasks (with optional filters) |
| `GET` | `/tasks/{id}` | Get a single task by ID |
| `PATCH` | `/tasks/{id}` | Update a task |
| `DELETE` | `/tasks/{id}` | Delete a task |

### Query String Filters (GET /tasks)

- `?status=TODO` — filter by status (`TODO`, `IN_PROGRESS`, `DONE`)
- `?priority=HIGH` — filter by priority (`LOW`, `MEDIUM`, `HIGH`)
- `?assignee=Jane` — filter by assignee
- Filters can be combined: `?status=TODO&priority=HIGH`

## Task Data Model

```json
{
  "taskId": "550e8400-e29b-41d4-a716-446655440000",
  "title": "Set up CI/CD pipeline",
  "description": "Configure CodePipeline for auto-deployment",
  "status": "TODO",
  "priority": "HIGH",
  "assignee": "Jane",
  "createdAt": "2026-04-29T10:00:00.000Z",
  "updatedAt": "2026-04-29T10:00:00.000Z"
}
```

## Project Structure

```
task-tracker-api/
├── src/
│   ├── handlers/
│   │   ├── createTask.js     # POST /tasks
│   │   ├── getTasks.js       # GET /tasks
│   │   ├── getTask.js        # GET /tasks/{id}
│   │   ├── updateTask.js     # PATCH /tasks/{id}
│   │   └── deleteTask.js     # DELETE /tasks/{id}
│   └── utils/
│       ├── dynamodb.js       # Shared DynamoDB client
│       └── response.js       # Shared HTTP response helpers
├── tests/
│   ├── createTask.test.js
│   └── getTasks.test.js
├── template.yaml             # AWS SAM infrastructure definition
├── buildspec.yml             # CodeBuild CI/CD instructions
└── package.json
```

## Prerequisites

- [Node.js 18+](https://nodejs.org/)
- [AWS CLI](https://aws.amazon.com/cli/) configured with your credentials
- [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html)
- An AWS account

## Local Development

```bash
# Install dependencies
npm install

# Run tests
npm test

# Run tests with coverage report
npm test -- --coverage
```

## Deployment

### Manual (first time)

```bash
# Build the application
sam build

# Deploy interactively (walks you through config)
sam deploy --guided
```

### Via CI/CD Pipeline

Push to the `main` branch — CodePipeline picks up the change automatically, runs tests via CodeBuild, and deploys if tests pass.

## Example API Calls

```bash
# Set your API base URL
BASE_URL="https://your-api-id.execute-api.eu-west-1.amazonaws.com/dev"

# Create a task
curl -X POST $BASE_URL/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Fix login bug","priority":"HIGH","assignee":"Jane"}'

# Get all tasks
curl $BASE_URL/tasks

# Get tasks in progress
curl "$BASE_URL/tasks?status=IN_PROGRESS"

# Get a specific task
curl $BASE_URL/tasks/{taskId}

# Move a task to done
curl -X PATCH $BASE_URL/tasks/{taskId} \
  -H "Content-Type: application/json" \
  -d '{"status":"DONE"}'

# Delete a task
curl -X DELETE $BASE_URL/tasks/{taskId}
```
