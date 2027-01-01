pipeline {
    agent any

    options {
        // Two overlapping runs of the same branch would fight over the same Deployment.
        disableConcurrentBuilds()
        timeout(time: 105, unit: 'MINUTES')
    }

    environment {
        AWS_REGION      = 'ap-south-1'
        AWS_ACCOUNT_ID  = '379220350808'
        IMAGE_REGISTRY  = '379220350808.dkr.ecr.ap-south-1.amazonaws.com'
        IMAGE_NAME      = 'oan-identitygovernance-ui'
        ECR_REPO        = 'eoan/oan-identitygovernance-ui/identitygovernance-ui'
    }

    stages {

        stage('Checkout') {
            steps {
                checkout scm
                script {
                    // develop builds the image and deploys it to oan_dev. staging builds nothing: its stages at the end
                    // promote what develop built from the same source tree to the QA cluster. main builds nothing:
                    // its last stages give the staging build an -rc version, open the oan-helm pull request that releases
                    // it to UAT and install it there. Anything else
                    // (e.g. PR builds) only runs checkout + install/test.
                    env.TARGET_ENV = env.BRANCH_NAME == 'staging' ? 'staging' : 'develop'

                    // Immutable, traceable tag: <env>-<build number>-<short git sha>
                    def sha = sh(returnStdout: true, script: 'git rev-parse --short=7 HEAD').trim()
                    env.IMAGE_TAG_BUILD = "${env.TARGET_ENV}-${env.BUILD_NUMBER}-${sha}"
                    env.FULL_IMAGE      = "${env.IMAGE_REGISTRY}/${env.IMAGE_NAME}:${env.IMAGE_TAG_BUILD}"
                    echo "Branch ${env.BRANCH_NAME} -> image ${env.FULL_IMAGE}"
                }
            }
        }

        stage('Install & test') {
            steps {
                // package.json needs node >= 24 and the repo uses pnpm, so run in a node 24 container
                // instead of depending on whatever Node the Jenkins host has.
                sh '''
                    docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp \
                        -v "$PWD":/app -w /app node:24-alpine \
                        sh -c "npx -y pnpm@11.17.0 install --frozen-lockfile && npx -y pnpm@11.17.0 run lint"
                '''
            }
        }

        stage('Build image') {
            when { branch 'develop' }
            steps {
                // Dockerfile lives at the repo root
                sh '''
                    docker build --pull \
                        -t "$FULL_IMAGE" \
                        .
                '''
            }
        }

        // ---- develop -> Helm release `identitygovernance-ui` on the oan_dev k3s node ----
        // The image built above is pushed under eoan/oan-identitygovernance-ui/identitygovernance-ui:<version>-develop.<build>,
        // the tag that is also the chart version.
        stage('Push image (helm)') {
            when { branch 'develop' }
            steps {
                withCredentials([[
                    $class: 'AmazonWebServicesCredentialsBinding',
                    credentialsId: 'aws-ecr-creds'
                ]]) {
                    script {
                        env.IMMUTABLE_TAG = sh(returnStdout: true, script: 'python3 ci/package_chart.py version').trim()
                    }
                    sh '''#!/usr/bin/env bash
                        set -euo pipefail
                        IMAGE_URI="${IMAGE_REGISTRY}/${ECR_REPO}"

                        aws ecr get-login-password --region "$AWS_REGION" \
                            | docker login --username AWS --password-stdin "$IMAGE_REGISTRY"

                        # ECR does not create a repository on push.
                        aws ecr describe-repositories --region "$AWS_REGION" --repository-names "$ECR_REPO" >/dev/null 2>&1 \
                            || aws ecr create-repository --region "$AWS_REGION" --repository-name "$ECR_REPO" >/dev/null

                        docker tag "$FULL_IMAGE" "${IMAGE_URI}:${IMMUTABLE_TAG}"
                        docker push "${IMAGE_URI}:${IMMUTABLE_TAG}"
                        docker rmi "${IMAGE_URI}:${IMMUTABLE_TAG}" || true
                        echo "Pushed ${IMAGE_URI}:${IMMUTABLE_TAG}"
                    '''
                }
            }
        }

        // staging: `promote` instead of `package`: develop's chart for this source tree, its image tagged for staging.
        stage('Package chart') {
            when { anyOf { branch 'develop'; branch 'staging' } }
            steps {
                script {
                    env.IMMUTABLE_TAG    = sh(returnStdout: true, script: 'python3 ci/package_chart.py version').trim()
                    env.IMAGE_TAG        = env.IMMUTABLE_TAG
                    env.SOURCE_COMMIT    = sh(returnStdout: true, script: 'git rev-parse --verify HEAD').trim()
                    env.COMMIT_SUBJECT   = sh(returnStdout: true, script: 'git log -1 --pretty=%s').trim()
                    env.IMAGE_REPOSITORY = "${env.IMAGE_REGISTRY}/${env.ECR_REPO}"
                }
                withCredentials([[
                    $class: 'AmazonWebServicesCredentialsBinding',
                    credentialsId: 'aws-ecr-creds'
                ]]) {
                    script {
                        if (env.BRANCH_NAME == 'develop') {
                            // The chart pins the image by digest, which the staging promotion needs to tag the same image.
                            env.IMAGE_DIGEST = sh(returnStdout: true, script: 'aws ecr describe-images --region "$AWS_REGION" --repository-name "$ECR_REPO" --image-ids imageTag="$IMMUTABLE_TAG" --query "imageDetails[0].imageDigest" --output text').trim()
                        }
                        if (env.BRANCH_NAME == 'staging') {
                            // The workspace holds the staging branch only; promote needs the develop commits the chart index names.
                            withCredentials([gitUsernamePassword(credentialsId: scm.userRemoteConfigs[0].credentialsId, gitToolName: 'Default')]) {
                                sh 'git fetch --quiet --no-tags origin +refs/heads/develop:refs/remotes/origin/develop'
                            }
                        }
                    }
                    sh "python3 ci/package_chart.py ${env.BRANCH_NAME == 'staging' ? 'promote' : 'package'}"
                }
                // The deploy stage runs on the VPN deploy agent, which gets the archive from here.
                stash name: 'built-chart', includes: 'built-chart/**'
            }
        }

        stage('develop → oan_dev (helm)') {
            when { beforeAgent true; branch 'develop' }
            agent { label 'oan-ci-deploy' }   // VPN agent with helm and kubectl that reaches the oan_dev API
            options { timeout(time: 15, unit: 'MINUTES') }
            steps {
                checkout scm
                sh 'rm -rf built-chart'
                unstash 'built-chart'
                withCredentials([file(credentialsId: 'oan-dev-kubeconfig', variable: 'KUBECONFIG')]) {
                    sh '''#!/usr/bin/env bash
                        set -euo pipefail
                        IMAGE_REPOSITORY="${IMAGE_REGISTRY}/${ECR_REPO}" \
                        IMMUTABLE_TAG="${IMMUTABLE_TAG}" \
                        bash ci/deploy-helm-dev.sh
                    '''
                }
            }
        }

        stage('staging → QA cluster (helm)') {
            when { beforeAgent true; branch 'staging' }
            agent { label 'oan-ci-deploy' }   // VPN agent with helm and kubectl; must reach the QA API
            options { timeout(time: 15, unit: 'MINUTES') }
            steps {
                checkout scm
                sh 'rm -rf built-chart'
                unstash 'built-chart'
                withCredentials([file(credentialsId: 'oan-qa-kubeconfig', variable: 'KUBECONFIG')]) {
                    sh '''#!/usr/bin/env bash
                        set -euo pipefail
                        DEPLOY_ENV=staging \
                        IMAGE_REPOSITORY="${IMAGE_REGISTRY}/${ECR_REPO}" \
                        IMMUTABLE_TAG="${IMMUTABLE_TAG}" \
                        bash ci/deploy-helm-dev.sh
                    '''
                }
            }
        }

        stage('Verify') {
            when { beforeAgent true; anyOf { branch 'develop'; branch 'staging' } }
            agent { label 'oan-ci-deploy' }
            steps {
                sh '''
                    # "/" has no landing page and redirects to /login, so verify /login directly.
                    url="https://identitygovernance.development.oanstaging.com/login"
                    [ "$BRANCH_NAME" = "staging" ] && url="https://identitygovernance.qa.oanstaging.com/login"
                    for i in $(seq 1 10); do
                        code=$(curl -s -o /dev/null -w "%{http_code}" -m 10 "$url" || true)
                        echo "attempt $i: $url -> $code"
                        [ "$code" = "200" ] && exit 0
                        sleep 6
                    done
                    echo "identitygovernance-ui did not return 200 at $url"
                    exit 1
                '''
            }
        }

        stage('Publish chart') {
            when { anyOf { branch 'develop'; branch 'staging' } }
            steps {
                // UNSTABLE, not failed: the image is already deployed.
                catchError(buildResult: 'UNSTABLE', stageResult: 'UNSTABLE') {
                    withCredentials([usernamePassword(credentialsId: 'oan-helm-fork-token', usernameVariable: 'GH_USER', passwordVariable: 'GH_TOKEN')]) {
                        sh 'python3 ci/package_chart.py publish'
                    }
                }
            }
        }

        // main equals staging, so its image and chart exist already: they only get the -rc version. The last stage installs
        // them on UAT from the branch of the oan-helm pull request, with helm/environments/uat. Merge that pull request once
        // the build is green, so oan-helm records what UAT runs.
        stage('main → release candidate chart') {
            when { branch 'main' }
            steps {
                script {
                    env.IMMUTABLE_TAG = sh(returnStdout: true, script: 'python3 ci/package_chart.py version').trim()
                    env.IMAGE_TAG = env.IMMUTABLE_TAG
                    env.SOURCE_COMMIT = sh(returnStdout: true, script: 'git rev-parse --verify HEAD').trim()
                    env.COMMIT_SUBJECT = sh(returnStdout: true, script: 'git log -1 --pretty=%s').trim()
                    env.IMAGE_REPOSITORY = "${env.IMAGE_REGISTRY}/${env.ECR_REPO}"
                    // The workspace holds main only; promote needs the staging and develop commits the chart index names.
                    withCredentials([gitUsernamePassword(credentialsId: scm.userRemoteConfigs[0].credentialsId, gitToolName: 'Default')]) {
                        sh 'git fetch --quiet --no-tags origin +refs/heads/staging:refs/remotes/origin/staging +refs/heads/develop:refs/remotes/origin/develop'
                    }
                }
                withCredentials([[
                    $class: 'AmazonWebServicesCredentialsBinding',
                    credentialsId: 'aws-ecr-creds'
                ]]) {
                    sh 'python3 ci/package_chart.py promote'
                }
                withCredentials([usernamePassword(credentialsId: 'oan-helm-fork-token', usernameVariable: 'GH_USER', passwordVariable: 'GH_TOKEN')]) {
                    sh 'python3 ci/package_chart.py publish'
                }
            }
        }

        stage('main → UAT release PR (oan-helm)') {
            when { branch 'main' }
            steps {
                withCredentials([usernamePassword(credentialsId: 'oan-helm-fork-token', usernameVariable: 'GH_USER', passwordVariable: 'GH_TOKEN')]) {
                    sh 'python3 ci/package_chart.py release-uat'
                }
            }
        }

        // Nothing reaches UAT unless every GitHub check of this commit passed, as in oan_farmer_app_service. It waits up to 30
        // minutes for running ones, here and not in the next stage, which holds the only executor of its label.
        stage('main → checks green') {
            when { branch 'main' }
            steps {
                withCredentials([usernamePassword(credentialsId: 'oan-helm-fork-token', usernameVariable: 'GH_USER', passwordVariable: 'GH_TOKEN')]) {
                    sh '''#!/usr/bin/env bash
                        set -euo pipefail
                        check=$(mktemp)
                        trap 'rm -f "$check"' EXIT
                        curl -fsSL --retry 3 -o "$check" \
                            https://raw.githubusercontent.com/Centre-for-Open-Societal-Systems/oan-helm/main/scripts/ci/require_green_checks.sh
                        bash "$check" Centre-for-Open-Societal-Systems/oan_identitygovernance_ui HEAD
                    '''
                }
            }
        }

        // Every merge to main is installed on UAT, from the branch the release pull request was opened with: only the UI,
        // never the service, which has its own repository and release. The script stops before any change when the
        // cluster is not oan-cluster, the version cannot be told to be newer than what UAT runs (the first -rc after a -staging
        // version of the same N.N.N is installed by hand), or the dry run fails. After a failed install, fix the cause and
        // start a build of main by hand (only that may upgrade a failed release).
        stage('main → UAT oan-cluster (helm)') {
            when { beforeAgent true; branch 'main' }
            // The registries' prod deploys run here: ATI allows only the Jenkins controller's address. It has one executor,
            // shared with them, and neither helm nor kubectl: both run from the images those deploys use. Never build here.
            agent { label 'ati-prod-deploy' }
            options { timeout(time: 60, unit: 'MINUTES') }
            steps {
                script {
                    env.RETRY_FAILED = currentBuild.getBuildCauses('hudson.model.Cause$UserIdCause').isEmpty() ? '0' : '1'
                }
                withCredentials([file(credentialsId: 'uat-identitygovernance-kubeconfig', variable: 'KUBECONFIG')]) {
                    sh '''#!/usr/bin/env bash
                        set -euo pipefail
                        release="uat/oan-identitygovernance-ui-$IMMUTABLE_TAG"
                        rm -rf oan-helm-uat uat-tools
                        trap 'rm -rf "$WORKSPACE/oan-helm-uat" "$WORKSPACE/uat-tools"' EXIT
                        git clone --quiet --depth 1 --filter=blob:none --sparse --no-checkout --branch "$release" \
                            https://github.com/Centre-for-Open-Societal-Systems/oan-helm.git oan-helm-uat
                        cd oan-helm-uat
                        git sparse-checkout set scripts/ci environments/ati
                        git checkout --quiet "$release"

                        # Commands on PATH, not functions: oan-helm's scripts start shells of their own. Temporary files
                        # go under the workspace, the only folder the containers see.
                        mkdir -p "$WORKSPACE/uat-tools/tmp"
                        tool() {
                            {
                                echo '#!/bin/sh'
                                echo 'exec docker run --rm -i --network host -u "$(id -u):$(id -g)" -e HOME=/tmp -e KUBECONFIG=/kubeconfig -v "$KUBECONFIG:/kubeconfig:ro" -v "$WORKSPACE:$WORKSPACE" -w "$PWD" '"$2"' "$@"'
                            } > "$WORKSPACE/uat-tools/$1"
                            chmod +x "$WORKSPACE/uat-tools/$1"
                        }
                        tool helm alpine/helm:3.19.0
                        tool kubectl registry.k8s.io/kubectl:v1.31.4
                        export PATH="$WORKSPACE/uat-tools:$PATH" TMPDIR="$WORKSPACE/uat-tools/tmp"

                        bash scripts/ci/deliver_uat_app.sh identitygovernance identitygovernance-ui
                    '''
                }
            }
        }
    }

    post {
        failure {
            echo "identitygovernance-ui ${env.BRANCH_NAME} deploy failed. Check the stage logs above."
        }
    }
}
