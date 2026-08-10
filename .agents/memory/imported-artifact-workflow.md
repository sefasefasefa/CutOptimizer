---
name: Imported artifact workflow
description: Reliable sequence for importing an existing GitHub app into a registered Replit artifact.
---

When an existing repository already contains a complete application, artifact registration may scaffold or replace application source files. Preserve the generated artifact metadata, then restore the repository's source files and dependencies before restarting the managed workflow.

**Why:** The artifact registry needs its own metadata and workflow configuration, while the imported repository remains the source of truth for the app's implementation.

**How to apply:** Clone and inspect the repository, register a fresh artifact when needed, copy the imported source back over the scaffold, keep `.replit-artifact/artifact.toml`, install dependencies, run typecheck/build, restart the managed workflow, and verify the preview.