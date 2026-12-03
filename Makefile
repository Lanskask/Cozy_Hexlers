.DEFAULT_GOAL := help
PY := PYTHONPATH=scripts scripts/.venv/bin/python

.PHONY: goals-excellent verify-firefox size-study soak help setup scripts-setup scripts-test goals-reachable assets dev build test lint verify screenshot open

help: ## Show this help
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-16s %s\n", $$1, $$2}'

setup: ## Install dependencies
	bun install

scripts-setup: ## Create scripts/.venv with Python playwright and pytest
	python3 -m venv scripts/.venv
	scripts/.venv/bin/pip install -q -r scripts/requirements.txt

scripts-test: ## Run the tests of scripts/common
	$(PY) -m pytest -q scripts/tests

goals-reachable: build ## Bot plays several seeds in headless Chrome: is the hex goal reachable, when are goals done
	$(PY) scripts/stages/iteration_7_goals_reachable.py

goals-excellent: build ## Bot plus spammed quarries/woodcutters must reach 3 stars on hills and b
	$(PY) scripts/stages/iteration_7_goals_reachable.py --excellent --min-stars=3 hills b

assets: ## Copy the models listed in src/assets/catalog.ts from assets-raw/
	$(PY) scripts/copy_assets.py

dev: ## Start the dev server with hot reload
	bun run dev

build: ## Build the single-file game into dist/index.html
	bun run build

test: ## Run unit tests
	bun run test

lint: ## Type-check
	bun run lint

verify: build ## Headless Chrome on dist/index.html: no console errors, then the stage chain check and screenshots
	$(PY) scripts/verify_build.py
	$(PY) scripts/stages/iteration_5_full_chain.py
	$(PY) scripts/stages/iteration_6_watchtower.py
	$(PY) scripts/stages/iteration_7_scoring.py
	$(PY) scripts/stages/iteration_8_comedy.py
	$(PY) scripts/stages/iteration_9_saves.py
	$(PY) scripts/stages/iteration_9_verifier.py

verify-firefox: build ## Same checks as verify, in headless Firefox (needs `playwright install firefox`)
	for s in verify_build.py stages/iteration_5_full_chain.py stages/iteration_6_watchtower.py stages/iteration_7_scoring.py stages/iteration_8_comedy.py stages/iteration_9_saves.py stages/iteration_9_verifier.py; do $(PY) scripts/$$s --browser firefox || exit 1; done

soak: build ## 10 simulated minutes in headless Chrome: DOM nodes and bubbles stay bounded
	$(PY) scripts/stages/iteration_8_soak.py

screenshot: build ## Screenshot the built game into dist-screenshot.png
	$(PY) scripts/screenshot.py

open: build ## Build and open the game in the default browser
	open dist/index.html

size-study: ## Build the throwaway study page and render the size/footprint screenshots into docs/size-study/
	$(PY) scripts/stages/size_study.py
