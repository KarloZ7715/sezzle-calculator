.PHONY: backend-dev backend-test backend-cover backend-vet frontend-dev frontend-test frontend-cover frontend-lint frontend-typecheck frontend-build test docker-up docker-down

backend-dev:
	cd backend && go run ./cmd/server

backend-vet:
	cd backend && go vet ./...

backend-test:
	cd backend && go test -race ./...

backend-cover:
	cd backend && go test -race -coverprofile=coverage.out ./... && go tool cover -func=coverage.out

frontend-dev:
	cd frontend && pnpm dev

frontend-typecheck:
	cd frontend && pnpm typecheck

frontend-lint:
	cd frontend && pnpm lint

frontend-test:
	cd frontend && pnpm test

frontend-cover:
	cd frontend && pnpm test -- --coverage

frontend-build:
	cd frontend && pnpm build

test: backend-vet backend-test frontend-typecheck frontend-lint frontend-test

docker-up:
	docker compose up --build

docker-down:
	docker compose down
