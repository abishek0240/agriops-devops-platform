
pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        skipDefaultCheckout(true)
    }

    environment {
        DOCKERHUB_USERNAME = 'abishek1122'
        IMAGE_TAG = "build-${BUILD_NUMBER}"
        APP_SERVER = '172.31.45.79'
    }

    stages {

        stage('Checkout') {
            steps {
                checkout scm
                echo 'AgriOps source code checked out successfully.'
            }
        }

        stage('Backend Validation') {
            steps {
                sh '''
                    docker run --rm \
                      -v "$WORKSPACE/backend:/app" \
                      -w /app \
                      python:3.13-slim \
                      python -m py_compile main.py
                '''
            }
        }

        stage('Build Backend Image') {
            steps {
                sh '''
                    docker build --pull \
                      -t ${DOCKERHUB_USERNAME}/agriops-backend:${IMAGE_TAG} \
                      -t ${DOCKERHUB_USERNAME}/agriops-backend:latest \
                      ./backend
                '''
            }
        }

        stage('Build Frontend Image') {
            steps {
                sh '''
                    docker build --pull \
                      -t ${DOCKERHUB_USERNAME}/agriops-frontend:${IMAGE_TAG} \
                      -t ${DOCKERHUB_USERNAME}/agriops-frontend:latest \
                      ./frontend
                '''
            }
        }

        stage('Push Images to Docker Hub') {
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: 'dockerhub-creds',
                        usernameVariable: 'DOCKERHUB_USER',
                        passwordVariable: 'DOCKERHUB_TOKEN'
                    )
                ]) {
                    sh '''
                        set +x
                        trap 'docker logout >/dev/null 2>&1 || true' EXIT

                        echo "$DOCKERHUB_TOKEN" | docker login \
                          --username "$DOCKERHUB_USER" \
                          --password-stdin

                        docker push ${DOCKERHUB_USERNAME}/agriops-backend:${IMAGE_TAG}
                        docker push ${DOCKERHUB_USERNAME}/agriops-backend:latest

                        docker push ${DOCKERHUB_USERNAME}/agriops-frontend:${IMAGE_TAG}
                        docker push ${DOCKERHUB_USERNAME}/agriops-frontend:latest
                    '''
                }
            }
        }

        stage('Deploy to Application EC2') {
            steps {
                withCredentials([
                    sshUserPrivateKey(
                        credentialsId: 'agriops-deploy-key',
                        keyFileVariable: 'SSH_KEY',
                        usernameVariable: 'SSH_USER'
                    )
                ]) {
                    sh '''
                        set -eu

                        ssh -i "$SSH_KEY" \
                          -o BatchMode=yes \
                          -o StrictHostKeyChecking=yes \
                          "$SSH_USER@$APP_SERVER" \
                          "cd /home/ubuntu/agriops-devops-platform &&
                           git pull --ff-only origin main &&
                           sudo env IMAGE_TAG=${IMAGE_TAG} docker compose \
                             --env-file .env \
                             -f deployment/compose.yaml pull &&
                           sudo env IMAGE_TAG=${IMAGE_TAG} docker compose \
                             --env-file .env \
                             -f deployment/compose.yaml up -d --remove-orphans &&
                           sudo docker compose \
                             --env-file .env \
                             -f deployment/compose.yaml ps"
                    '''
                }
            }
        }

        stage('Deployment Health Check') {
            steps {
                withCredentials([
                    sshUserPrivateKey(
                        credentialsId: 'agriops-deploy-key',
                        keyFileVariable: 'SSH_KEY',
                        usernameVariable: 'SSH_USER'
                    )
                ]) {
                    sh '''
                        ssh -i "$SSH_KEY" \
                          -o BatchMode=yes \
                          -o StrictHostKeyChecking=yes \
                          "$SSH_USER@$APP_SERVER" \
                          "for i in \\$(seq 1 30); do
                             if curl -fsS http://127.0.0.1/health/ready; then
                               echo 'AgriOps health check passed'
                               exit 0
                             fi
                             sleep 2
                           done
                           exit 1"
                    '''
                }
            }
        }
    }

    post {
        success {
            echo 'AgriOps CI/CD pipeline completed successfully!'
        }

        failure {
            echo 'AgriOps pipeline failed. Check Console Output.'
        }
    }
}
