pipeline {
    agent any

    environment {
        DOCKERHUB_USERNAME = 'abishek1122'
        IMAGE_TAG = "build-${BUILD_NUMBER}"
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

                        echo "$DOCKERHUB_TOKEN" | docker login \
                          --username "$DOCKERHUB_USER" \
                          --password-stdin

                        docker push ${DOCKERHUB_USERNAME}/agriops-backend:${IMAGE_TAG}
                        docker push ${DOCKERHUB_USERNAME}/agriops-backend:latest

                        docker push ${DOCKERHUB_USERNAME}/agriops-frontend:${IMAGE_TAG}
                        docker push ${DOCKERHUB_USERNAME}/agriops-frontend:latest

                        docker logout
                    '''
                }
            }
        }
    }

    post {
        success {
            echo 'AgriOps Docker images successfully published.'
        }
        failure {
            echo 'AgriOps CI pipeline failed. Check the stage logs.'
        }
    }
}
