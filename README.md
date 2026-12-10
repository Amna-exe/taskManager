# Task Manager: Jenkins CI/CD project

A small, responsive task manager built with HTML, CSS, vanilla JavaScript, Node.js 18, Express, and MongoDB 6. The project includes a reproducible build script, a production Docker image, Jenkins pipeline, and a Selenium/pytest browser-test container.

## Requirements

- Node.js 18 and npm
- MongoDB 6, running locally or available through `MONGO_URI`
- Docker for container and Selenium testing

## Run locally

1. Start MongoDB, for example with `mongod --dbpath <your-data-directory>`.
2. Install dependencies and start the application:

   ```sh
   npm ci
   npm start
   ```

   To use a non-default MongoDB URI, set `MONGO_URI` before starting. The default is `mongodb://localhost:27017/taskdb`.
3. Open [http://localhost:3000](http://localhost:3000). Check the database connection at [http://localhost:3000/health](http://localhost:3000/health).

## REST API

| Method | Path | Successful response |
| --- | --- | --- |
| GET | `/health` | `200` with database status, or `503` while MongoDB is disconnected |
| GET | `/api/tasks` | `200` and a JSON array |
| POST | `/api/tasks` | `201` and the created task; send `{"title":"Prepare assignment"}` |
| PUT | `/api/tasks/:id/toggle` | `200` and the task with its completion state toggled |
| DELETE | `/api/tasks/:id` | `204` with no response body |

Invalid task titles return `400`; unknown task IDs return `404`. Requests that require MongoDB return `503` when it is disconnected.

## Lint and build

```sh
npm ci
npm run lint
npm run build
```

The build produces `dist/server.js`, the production package files, `dist/public/`, and `dist/build-info.json`. Build metadata includes a timestamp and build number. For repeatable metadata, set `SOURCE_DATE_EPOCH` to a Unix timestamp and `BUILD_NUMBER` before running the build.

## Run with Docker

Build the distributable and application image:

```sh
npm ci
npm run build
docker build -t task-manager .
```

Run MongoDB on a Docker network named `task-manager`, then run the app with `MONGO_URI=mongodb://mongo-db:27017/taskdb`. The application image listens on port 3000.

## Selenium tests

The browser suite includes TC01 through TC04: homepage heading, task creation, persistence after refresh, and task deletion. Each test uses a unique task title.

```sh
docker network create task-manager
docker run -d --name mongo-db --network task-manager \
  -v task-manager-mongo-data:/data/db mongo:6
docker run -d --name taskapp --network task-manager -p 3000:3000 \
  -e MONGO_URI=mongodb://mongo-db:27017/taskdb task-manager
docker build -t task-manager-selenium-tests -f tests/Dockerfile .
docker run --rm --network task-manager \
  -v "${PWD}/reports:/reports" \
  -e APP_URL=http://taskapp:3000 task-manager-selenium-tests
```

Pytest writes its JUnit report to `/reports/report.xml` in the test container. The Jenkinsfile mounts this directory into the Jenkins workspace and publishes the report.

## Jenkins

Configure Jenkins with the Node.js and Docker CLI prerequisites, a Docker daemon accessible to the agent, the GitHub plugin, and the Email Extension plugin. Configure a GitHub webhook to notify Jenkins of pushes and set `NOTIFICATION_EMAIL` in the Jenkinsfile or Jenkins job environment. The email account and SMTP settings belong in Jenkins/plugin configuration, not in this repository.

The five declarative pipeline stages lint, build, deploy MongoDB and the app on a dedicated Docker network, run the Selenium container, and send a build notification. MongoDB data is stored in the named Docker volume `task-manager-mongo-data`; pipeline cleanup removes only the named containers and intentionally preserves that volume.

## Notes

The pipeline uses `githubPush()`; configure the matching GitHub webhook to point at your Jenkins installation. Publicly accessible Jenkins deployments and AWS EC2 hosting require separate infrastructure and credentials; this project does not include credentials or claim that either has been configured.
