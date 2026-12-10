
pipeline {
    agent any

    options {
        disableConcurrentBuilds()
        timestamps()
    }

    triggers {
        githubPush()
    }

    parameters {
        string(
            name: 'NOTIFICATION_EMAIL',
            defaultValue: '',
            description: 'Email address for build notifications'
        )
    }

    environment {
        APP_IMAGE = 'task-manager-app:ci'
        TEST_IMAGE = 'task-manager-selenium-tests:ci'
        DOCKER_NETWORK = 'task-manager-ci'
        MONGO_VOLUME = 'task-manager-mongo-data'
        MONGO_CONTAINER = 'task-manager-mongo'
        APP_CONTAINER = 'task-manager-app'
        TEST_CONTAINER = 'task-manager-selenium-tests'
    }

    stages {

        stage('Code Linting') {
            agent {
                docker {
                    image 'node:18-alpine'
                    reuseNode true
                }
            }
            steps {
                sh 'npm ci'
                sh 'npm run lint'
            }
        }

        stage('Code Build') {
            agent {
                docker {
                    image 'node:18-alpine'
                    reuseNode true
                }
            }
            steps {
                sh 'npm ci'
                sh 'npm run build'
                sh 'test -f dist/server.js'
            }
        }

        stage('Containerized Deployment') {
            steps {
                sh '''
                    set -e

                    docker network inspect "$DOCKER_NETWORK" >/dev/null 2>&1 || \
                        docker network create "$DOCKER_NETWORK"

                    docker volume inspect "$MONGO_VOLUME" >/dev/null 2>&1 || \
                        docker volume create "$MONGO_VOLUME"

                    docker rm -f "$TEST_CONTAINER" "$APP_CONTAINER" "$MONGO_CONTAINER" \
                        >/dev/null 2>&1 || true

                    docker build --tag "$APP_IMAGE" .

                    docker run --detach \
                        --name "$MONGO_CONTAINER" \
                        --network "$DOCKER_NETWORK" \
                        --network-alias mongo-db \
                        --mount "source=$MONGO_VOLUME,target=/data/db" \
                        --health-cmd 'mongosh --quiet --eval "db.adminCommand({ ping: 1 })"' \
                        --health-interval 5s \
                        --health-timeout 5s \
                        --health-retries 20 \
                        mongo:6

                    for attempt in $(seq 1 60); do
                        status=$(docker inspect --format='{{.State.Health.Status}}' "$MONGO_CONTAINER")

                        if [ "$status" = healthy ]; then
                            break
                        fi

                        if [ "$status" = unhealthy ]; then
                            docker logs "$MONGO_CONTAINER"
                            exit 1
                        fi

                        sleep 2
                    done

                    status=$(docker inspect --format='{{.State.Health.Status}}' "$MONGO_CONTAINER")

                    if [ "$status" != healthy ]; then
                        docker logs "$MONGO_CONTAINER"
                        echo 'MongoDB did not become healthy in time.'
                        exit 1
                    fi

                    docker run --detach \
                        --name "$APP_CONTAINER" \
                        --network "$DOCKER_NETWORK" \
                        --network-alias taskapp \
                        --publish 3000:3000 \
                        --env MONGO_URI=mongodb://mongo-db:27017/taskdb \
                        "$APP_IMAGE"

                    for attempt in $(seq 1 30); do
                        if curl --fail --silent http://localhost:3000/health >/dev/null; then
                            echo 'Task Manager is running successfully.'
                            exit 0
                        fi

                        sleep 2
                    done

                    docker logs "$APP_CONTAINER"
                    echo 'Task Manager did not become healthy in time.'
                    exit 1
                '''
            }
        }

        stage('Containerized Selenium Testing') {
            steps {
                sh '''
                    set -e

                    mkdir -p reports

                    docker rm -f "$TEST_CONTAINER" >/dev/null 2>&1 || true

                    docker build \
                        --tag "$TEST_IMAGE" \
                        --file tests/Dockerfile .

                    docker run --name "$TEST_CONTAINER" \
                        --network "$DOCKER_NETWORK" \
                        --volume "$WORKSPACE/reports:/reports" \
                        --env APP_URL=http://taskapp:3000 \
                        --env BASE_URL=http://taskapp:3000 \
                        "$TEST_IMAGE"
                '''
            }

            post {
                always {
                    junit(
                        allowEmptyResults: true,
                        testResults: 'reports/report.xml'
                    )

                    archiveArtifacts(
                        artifacts: 'reports/report.xml',
                        allowEmptyArchive: true
                    )
                }
            }
        }
    }

    post {
        success {
            script {
                if (params.NOTIFICATION_EMAIL?.trim()) {
                    emailext(
                        to: params.NOTIFICATION_EMAIL,
                        subject: "Task Manager Build ${env.BUILD_NUMBER}: SUCCESS",
                        body: """
Task Manager CI/CD build completed successfully.

Build Number: ${env.BUILD_NUMBER}
Status: SUCCESS
Build URL: ${env.BUILD_URL}

The Selenium test report is attached.
                        """,
                        attachmentsPattern: 'reports/report.xml'
                    )
                } else {
                    echo 'No notification email provided.'
                }
            }
        }

        failure {
            script {
                if (params.NOTIFICATION_EMAIL?.trim()) {
                    emailext(
                        to: params.NOTIFICATION_EMAIL,
                        subject: "Task Manager Build ${env.BUILD_NUMBER}: FAILURE",
                        body: """
Task Manager CI/CD build failed.

Build Number: ${env.BUILD_NUMBER}
Status: FAILURE
Build URL: ${env.BUILD_URL}

Check the Jenkins console output for details.
The Selenium report is attached if it was generated.
                        """,
                        attachmentsPattern: 'reports/report.xml'
                    )
                } else {
                    echo 'No notification email provided.'
                }
            }
        }

        cleanup {
            sh '''
                docker rm -f "$TEST_CONTAINER" "$APP_CONTAINER" "$MONGO_CONTAINER" \
                    >/dev/null 2>&1 || true
            '''
        }
    }
}
