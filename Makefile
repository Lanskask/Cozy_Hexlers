.DEFAULT_GOAL := help
.PHONY: help setup assets dev build test lint verify open

help: ## Show this help
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-10s %s\n", $$1, $$2}'

setup: ## Install dependencies
	bun install

assets: ## Copy the models listed in src/assets/catalog.ts from assets-raw/
	bun scripts/copy-assets.mjs

dev: ## Start the dev server with hot reload
	bun run dev

build: ## Build the single-file game into dist/index.html
	bun run build

test: ## Run unit tests
	bun run test

lint: ## Type-check
	bun run lint

verify: build ## Open dist/index.html over file:// in headless Chrome and check for console errors
	bun run verify

open: build ## Build and open the game in the default browser
	open dist/index.html
