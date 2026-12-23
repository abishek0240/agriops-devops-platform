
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
        AWS_REGION = 'ap-southeast-2'
        EKS_CLUSTER = 'agriops-eks'
        K8S_NAMESPACE = 'agriops'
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

        stage('Application EC2 Health Check') {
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
                          "for i in \\$(seq 1 30); do
                             if curl -fsS http://127.0.0.1/health/ready; then
                               echo 'Application EC2 health check passed'
                               exit 0
                             fi
                             sleep 2
                           done
                           exit 1"
                    '''
                }
            }
        }

        stage('Configure EKS Access') {
            steps {
                sh '''
                    set -eu
                    export AWS_PAGER=""

                    mkdir -p "$WORKSPACE/.kube"

                    aws eks update-kubeconfig \
                      --region "$AWS_REGION" \
                      --name "$EKS_CLUSTER" \
                      --kubeconfig "$WORKSPACE/.kube/config"

                    export KUBECONFIG="$WORKSPACE/.kube/config"

                    kubectl get nodes
                '''
            }
        }

        stage('Deploy to EKS') {
            steps {
                sh '''
                    set -eu
                    export KUBECONFIG="$WORKSPACE/.kube/config"

                    kubectl apply -f kubernetes/agriops.yaml

                    kubectl set image deployment/backend \
                      backend=${DOCKERHUB_USERNAME}/agriops-backend:${IMAGE_TAG} \
                      -n "$K8S_NAMESPACE"

                    kubectl set image deployment/frontend \
                      frontend=${DOCKERHUB_USERNAME}/agriops-frontend:${IMAGE_TAG} \
                      -n "$K8S_NAMESPACE"

                    kubectl rollout status deployment/backend \
                      -n "$K8S_NAMESPACE" --timeout=180s

                    kubectl rollout status deployment/frontend \
                      -n "$K8S_NAMESPACE" --timeout=180s
                '''
            }
        }

        stage('EKS Deployment Verification') {
            steps {
                sh '''
                    set -eu
                    export KUBECONFIG="$WORKSPACE/.kube/config"

                    kubectl get pods -n "$K8S_NAMESPACE"
                    kubectl get services -n "$K8S_NAMESPACE"

                    kubectl get deployment backend frontend \
                      -n "$K8S_NAMESPACE"
                '''
            }
        }
    }

    post {
        always {
            sh 'rm -rf "$WORKSPACE/.kube"'
        }

        success {
            echo 'AgriOps CI/CD pipeline completed successfully on Application EC2 and EKS!'
        }

        failure {
            echo 'AgriOps pipeline failed. Check Console Output.'
        }
    }
}
