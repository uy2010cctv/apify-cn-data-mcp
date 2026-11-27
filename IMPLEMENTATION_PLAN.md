# China Data Actor Hardening and MCP Implementation Plan

**Goal:** Harden Actors 14–20 without changing input/output keys or PPE event names; build a dependency-free Node 22 MCP repository.

**Architecture:** Each Actor remains self-contained for Docker builds. Standard-library tests mock SDK and network dependencies. The MCP server separates stdio JSON-RPC dispatch, tool catalog, validation and Apify HTTP transport. No live Actor runs or publication.

**Write boundary:** Only Actors 14–20 and this MCP directory. Protected Actors 01–13 and manifest are hashed read-only. Global board, raw knowledge and shared memory are outside the authorized boundary.

- [x] Read each assigned Actor source, JSON, Dockerfile, requirements and README completely.
- [x] Add failing regression tests for timeout/retry, invalid response, input validation, PPE and empty data; for Actor 14 include redirect SSRF and temporary-file cleanup.
- [x] Harden sources, preserve contracts and PPE names, run isolated unittest suites without real dependencies/network.
- [x] Upgrade seven English READMEs with exact examples, four integrations, local configured PPE cost tables and honest BYOK/memory caveats.
- [x] Add MCP protocol/transport tests before server implementation, including initialize, initialized, ping, list/call, errors and mock HTTP subprocess stdio.
- [x] Implement package.json/bin, tool catalog from manifest, server.mjs, apify_client.mjs, smithery.yaml and MIT license.
- [x] Add aggregate Actor syntax/JSON/Schema/test runner and validate protected hashes.
- [x] Review specification compliance then code quality; fix findings and rerun both required acceptance commands.
- [x] Remove only generated caches inside authorized directories; save final audit evidence here.
