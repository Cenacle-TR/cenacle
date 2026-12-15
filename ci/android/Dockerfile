# SPDX-License-Identifier: AGPL-3.0-only
#
# The image the mobile-android job builds the Android app in: JDK 21 (Temurin), Node.js 26
# with pnpm (Capacitor copies the pairing page into the project) and the Android SDK
# (platform 37.0, build tools 36.0.0). Downloads are checked against their checksums;
# sdkmanager checks its own against Google's repository. Bump ANDROID_IMAGE in
# .gitlab-ci.yml when this file changes.
FROM golang:1.27.5-trixie@sha256:0927a69e8e51ee2a7c8a9eebd81faf0dc9b363f3192a7e84f8c9b41635565f3c

ARG JDK_URL=https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13%2B9/OpenJDK21U-jdk_x64_linux_hotspot_21.0.13_9.tar.gz
ARG JDK_SHA256=d7f5d5cf865a2902b70ff549b97586a7d3f234e016f041ab447ea740c7d66d1c
ARG NODE=26.13.0
ARG NODE_SHA256=d28a96af6c38596f6d9d97c0ee531c13d238d757742387d1928de822d959e997
ARG PNPM=12.29.0
ARG SDK_TOOLS_URL=https://dl.google.com/android/repository/commandlinetools-linux-16111833_latest.zip
ARG SDK_TOOLS_SHA256=0877a1d048fe4a24efe2eff536ca4223f7adeb58648bb81909d33c446918cfa8

LABEL cenacle.ci.keep="true"

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl git unzip xz-utils \
 && rm -rf /var/lib/apt/lists/*

RUN set -eu; \
    curl -fsSLo /tmp/jdk.tar.gz "$JDK_URL"; \
    echo "$JDK_SHA256  /tmp/jdk.tar.gz" | sha256sum -c -; \
    mkdir -p /opt/jdk; tar -xzf /tmp/jdk.tar.gz -C /opt/jdk --strip-components=1; rm /tmp/jdk.tar.gz; \
    curl -fsSLo /tmp/node.tar.xz "https://nodejs.org/dist/v$NODE/node-v$NODE-linux-x64.tar.xz"; \
    echo "$NODE_SHA256  /tmp/node.tar.xz" | sha256sum -c -; \
    mkdir -p /opt/node; tar -xJf /tmp/node.tar.xz -C /opt/node --strip-components=1; rm /tmp/node.tar.xz
ENV JAVA_HOME=/opt/jdk \
    ANDROID_HOME=/opt/android-sdk \
    PATH=/opt/jdk/bin:/opt/node/bin:/opt/android-sdk/cmdline-tools/latest/bin:$PATH

RUN set -eu; \
    npm install -g --prefix /usr/local "pnpm@$PNPM"; rm -rf /root/.npm; \
    curl -fsSLo /tmp/tools.zip "$SDK_TOOLS_URL"; \
    echo "$SDK_TOOLS_SHA256  /tmp/tools.zip" | sha256sum -c -; \
    mkdir -p "$ANDROID_HOME/cmdline-tools"; unzip -q /tmp/tools.zip -d /tmp/tools; rm /tmp/tools.zip; \
    mv /tmp/tools/cmdline-tools "$ANDROID_HOME/cmdline-tools/latest"; rm -rf /tmp/tools; \
    yes | sdkmanager --licenses >/dev/null; \
    sdkmanager --install "platforms;android-37.0" "build-tools;36.0.0" >/dev/null; \
    rm -rf /root/.android/cache
