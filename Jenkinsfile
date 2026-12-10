pipeline {
  agent any

  options {
    disableConcurrentBuilds()
    timestamps()
  }

  triggers {
    githubPush()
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

  parameters {
    string(
      name: 'NOTIFICATION_EMAIL',
      defaultValue: '',
      description: 'Optional recipient for build success and failure emails.'
    )
  }

  stages {
    stage('Code Linting') {
      steps {
        checkout scm
        sh 'npm ci'
        sh 'npm run lint'
      }
    }

    stage('Code Build') {
      steps {
        sh 'npm ci'
        sh 'npm run build'
        sh 'test -f dist/server.js'
      }
    }

    stage('Containerized Deployment') {
      steps {
        sh '''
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
          mkdir -p reports
          docker rm -f "$TEST_CONTAINER" >/dev/null 2>&1 || true
          docker build --tag "$TEST_IMAGE" --file tests/Dockerfile .
          docker run --name "$TEST_CONTAINER" \
            --network "$DOCKER_NETWORK" \
            --volume "$WORKSPACE/reports:/reports" \
            --env APP_URL=http://taskapp:3000 \
            "$TEST_IMAGE"
        '''
      }
      post {
        always {
          junit allowEmptyResults: true, testResults: 'reports/report.xml'
        }
      }
    }

    stage('Email Notification') {
      steps {
        script {
          if (currentBuild.currentResult == 'SUCCESS') {
            if (env.NOTIFICATION_EMAIL?.trim()) {
              emailext(
                to: env.NOTIFICATION_EMAIL,
                subject: "Task Manager build ${env.BUILD_NUMBER}: ${currentBuild.currentResult}",
                body: "Build ${env.BUILD_NUMBER} completed successfully: ${env.BUILD_URL}"
              )
            } else {
              echo 'Set NOTIFICATION_EMAIL to receive build notifications.'
            }
          }
        }
      }
    }
  }

  post {
    failure {
      script {
        if (env.NOTIFICATION_EMAIL?.trim()) {
          emailext(
            to: env.NOTIFICATION_EMAIL,
            subject: "Task Manager build ${env.BUILD_NUMBER}: FAILURE",
            body: "Build ${env.BUILD_NUMBER} failed. Review the console output: ${env.BUILD_URL}"
          )
        } else {
          echo 'Set NOTIFICATION_EMAIL to receive failure notifications.'
        }
      }
    }
    always {
      sh '''
        docker rm -f "$TEST_CONTAINER" "$APP_CONTAINER" "$MONGO_CONTAINER" \
          >/dev/null 2>&1 || true
      '''
    }
  }
}
