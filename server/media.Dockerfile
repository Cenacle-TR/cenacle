# SPDX-License-Identifier: AGPL-3.0-only
# Build from repository root, after operator make gen. No media is persisted.
FROM --platform=$BUILDPLATFORM golang:1.27.5-alpine3.25@sha256:8a75a689dd0c842764e6df05ff6d8a06fd2c2824f3668352f747bef28e6b39fa AS build
WORKDIR /src
COPY server/go.mod server/go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod go mod download
COPY server/ ./
COPY scripts/go-notices.sh /usr/local/bin/go-notices
ARG TARGETOS TARGETARCH VERSION=dev
# Capacity measurements only: TAGS=medialab (docs/operations/performance.md). Releases leave it empty.
ARG TAGS=
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \
    go build -trimpath -tags "${TAGS}" -ldflags "-s -w -X main.version=${VERSION}" -o /out/cenacle-media ./cmd/media/main.go \
 && CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go-notices ./cmd/media "Cenacle media" > /out/THIRD_PARTY_NOTICES.txt
FROM gcr.io/distroless/static-debian13:nonroot@sha256:8ce6dd87e9823c5b48dcfb2c8604714ccb351ce59607327bcc4957448da279b5
COPY --from=build /out/cenacle-media /usr/local/bin/cenacle-media
COPY LICENSE /licenses/LICENSE
COPY --from=build /out/THIRD_PARTY_NOTICES.txt /licenses/THIRD_PARTY_NOTICES.txt
ENV CENACLE_MEDIA_HTTP_ADDR=:7880
USER 65532:65532
EXPOSE 7880/tcp 7881/tcp 7882/udp
HEALTHCHECK --interval=10s --timeout=4s --retries=3 CMD ["/usr/local/bin/cenacle-media", "healthcheck"]
ENTRYPOINT ["/usr/local/bin/cenacle-media"]
CMD ["serve"]
