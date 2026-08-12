---
name: Imported GitHub artifact registration
description: Imported repositories with an existing artifact manifest may still need explicit artifact registration before their preview workflow appears.
---

When importing a repository that already contains an artifact manifest, treat source restoration and artifact registration as separate steps: register the clean artifact first, then restore the repository's source files while preserving the managed artifact metadata.

**Why:** The copied repository manifest was not discoverable by the workspace artifact registry until the artifact was registered explicitly.

**How to apply:** If an imported artifact does not appear in the artifact list, stage its source directory, register the artifact with the same slug and preview path, then restore the source and restart its managed workflow.