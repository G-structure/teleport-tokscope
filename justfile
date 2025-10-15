# Teleport TikTok Nooscope - Justfile

# Enter nix development shell
shell:
    nix develop

# Install dependencies and build (using nix)
setup:
    nix develop -c npm install
    nix develop -c npm run build

# Build TypeScript
build:
    nix develop -c npm run build

# Build nix packages
build-nix:
    nix build

# Build enclave docker images
build-images:
    nix build .#api-image
    nix build .#manager-image

# Start browser container
up:
    docker compose up -d

# Stop containers
down:
    docker compose down

# Clean output and stop containers
clean:
    npm run clean

# Start web interface (recommended)
web: build up
    nix develop -c node examples/tokscope-web.js

# Sample public For You feed
sample: build up
    nix develop -c node tokscope.js sample

# Sample authenticated feed
sample-auth: build up
    nix develop -c node tokscope.js sample --auth

# Authenticate with QR code
auth: build up
    nix develop -c node tokscope.js auth

# Get watch history
watch-history: build up
    nix develop -c node tokscope.js watch-history

# Check collection status
status: build
    nix develop -c node tokscope.js status

# Interactive menu
interactive: build up
    nix develop -c node tokscope.js

# Start development environment (modules + enclave)
dev:
    nix develop -c npm run dev

# Start module server only
dev-modules:
    nix develop -c npm run dev:modules

# Start enclave dev environment
dev-enclave:
    nix develop -c npm run dev:enclave

# Start enclave in audit mode
enclave:
    docker compose -f docker-compose-audit.yml up -d

# Build and start enclave
enclave-build:
    docker compose -f docker-compose-audit.yml up --build

# Show enclave logs
enclave-logs:
    docker compose -f docker-compose-audit.yml logs -f

# Start enclave dashboard
enclave-dashboard:
    nix develop -c node enclave-examples/dashboard.js

# Start workbench
workbench: build up
    nix develop -c node workbench.js

# Run tests
test: build
    nix develop -c npm run test-dev

# Run enclave tests
test-enclave:
    nix develop -c npm run test:enclave

# Check build
check:
    nix develop -c npm run check

# View browser (opens neko viewer)
viewer:
    @echo "Browser viewer available at http://localhost:8080"
    @echo "Username: neko | Password: neko"
