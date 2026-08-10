# 🌌 Singularity

![Node.js](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-404D59?style=for-the-badge)
![MongoDB](https://img.shields.io/badge/MongoDB-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)

**Selective Access File Container** — a secure file bundling layer with component-level permissions, hierarchical metadata organization, and incremental delta-based version control.

## Architecture

```mermaid
graph TD
    subgraph Clients
        A[Client Application]
    end

    subgraph "API Layer (Express)"
        B[Authentication Middleware]
        C[Permissions Middleware]
        D[Tree Traversal Engine]
        E[Delta Versioning System]
    end

    subgraph "Database (MongoDB)"
        F[(Containers)]
        G[(Tree Nodes)]
        H[(Permissions)]
        I[(Version Deltas)]
    end

    A -->|x-principal-id| B
    B --> C
    C --> D
    C --> E
    D -->|Compound Index Scans| G
    E -->|Snapshot Replay| I
    C -.-> H
    D -.-> F
```

## Features

- **Hierarchical tree schema** — nested directory/file metadata with materialized paths and ancestor chains
- **Compound MongoDB indexes** — `O(log n)` lookups on path, parent, depth, and ancestry queries
- **Component-level permissions** — grant `read`, `write`, or `admin` access scoped to specific tree paths
- **Delta versioning** — incremental version records with add/modify/remove snapshots and replay support
- **REST API** — endpoints for containers, tree traversal, search, permissions, and version history

## Quick Start

### Prerequisites

- Node.js 20+
- MongoDB 7+ (local or Docker)

### 1. Install dependencies

```bash
npm install
```

### 2. Start MongoDB

```bash
docker compose up -d
```

### 3. Configure environment

```bash
cp .env.example .env
```

### 4. Seed benchmark data (optional)

```bash
npm run seed
```

### 5. Run the API

```bash
npm run dev
```

The server starts at `http://localhost:3000`.

## API Overview

All authenticated routes require the `x-principal-id` header.

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Service health check |
| `POST` | `/api/containers` | Create a new file container |
| `GET` | `/api/containers` | List containers for the principal |
| `GET` | `/api/containers/:containerId` | Get container metadata |
| `GET` | `/api/containers/:containerId/tree/tree` | Fetch nested tree from a path |
| `GET` | `/api/containers/:containerId/tree/children` | List immediate children |
| `GET` | `/api/containers/:containerId/tree/node?path=` | Point lookup by path |
| `GET` | `/api/containers/:containerId/tree/ancestors?path=` | Fetch ancestor chain |
| `GET` | `/api/containers/:containerId/tree/search?q=` | Search nodes by name |
| `POST` | `/api/containers/:containerId/tree/nodes` | Create a file or directory |
| `PATCH` | `/api/containers/:containerId/tree/nodes` | Update node metadata |
| `DELETE` | `/api/containers/:containerId/tree/nodes` | Remove a subtree |
| `GET` | `/api/containers/:containerId/permissions` | List permissions (owner) |
| `POST` | `/api/containers/:containerId/permissions` | Grant component permission |
| `GET` | `/api/containers/:containerId/versions` | List version deltas |
| `GET` | `/api/containers/:containerId/versions/:version/replay` | Replay state to a version |

### Example

```bash
# Create a container
curl -X POST http://localhost:3000/api/containers \
  -H "Content-Type: application/json" \
  -H "x-principal-id: owner-001" \
  -d '{"name":"My Project Vault","description":"Demo container"}'

# Fetch children under /root (after seeding)
curl "http://localhost:3000/api/containers/<containerId>/tree/children?path=/root" \
  -H "x-principal-id: owner-001"

# Grant read access to a collaborator on a subtree
curl -X POST http://localhost:3000/api/containers/<containerId>/permissions \
  -H "Content-Type: application/json" \
  -H "x-principal-id: owner-001" \
  -d '{"principalId":"reader-001","role":"read","componentPath":"/root/projects"}'
```

Responses include `X-Query-Time-Ms` and `elapsedMs` fields for tree endpoints to support latency profiling.

## Performance Benchmarks

Seed a 10,000-directory container and run the benchmark harness:

```bash
npm run seed
npm run benchmark
```

The benchmark reports `p50`, `p95`, and average latency per scenario and writes `.benchmark-results.json`.

Target profile: **sub-50ms** retrieval for indexed path and children queries on large containers.

## Project Structure

```
src/
  config/         # Environment and database setup
  models/         # Container, TreeNode, Permission, VersionDelta schemas
  services/       # Business logic for trees, permissions, versions
  routes/         # Express REST endpoints
  middleware/     # Auth, access control, error handling
  utils/          # Tree builders, checksums, errors
scripts/
  seed.js         # 10k directory benchmark payload
  benchmark.js    # Latency measurement harness
tests/            # Unit tests
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Start production server |
| `npm run dev` | Start server with file watching |
| `npm run seed` | Populate MongoDB with benchmark data |
| `npm run benchmark` | Run retrieval latency benchmarks |
| `npm test` | Run unit tests |

## Indexing Strategy

`TreeNode` uses compound indexes optimized for container-scoped lookups:

- `{ containerId, path }` — unique path resolution
- `{ containerId, parentId, name }` — sibling enumeration
- `{ containerId, depth, type }` — depth-filtered scans
- `{ containerId, ancestorIds }` — subtree and ancestry queries

## License


