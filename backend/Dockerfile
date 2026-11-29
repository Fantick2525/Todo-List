FROM golang:1.27-alpine AS builder

WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /app/server ./cmd/api/main.go
RUN CGO_ENABLED=0 GOOS=linux go build -o /app/cli ./cmd/cli/main.go

FROM alpine:3.20

RUN apk add --no-cache ca-certificates tzdata
WORKDIR /app

COPY --from=builder /app/server /app/server
COPY --from=builder /app/cli /app/cli

EXPOSE 8080

CMD ["/app/server"]
