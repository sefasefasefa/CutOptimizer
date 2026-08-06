---
name: Imported artifact registration
description: Handling imported Replit web artifacts whose metadata is not visible to the artifact registry
---

Imported repositories can contain a valid `.replit-artifact/artifact.toml` while the runtime artifact registry remains empty. In that state, the managed artifact workflow name cannot be restarted or presented through artifact APIs.

**Why:** The app can still run normally, but trying to recreate or guess a managed workflow produces lookup failures and can create conflicting services.

**How to apply:** Confirm the existing artifact files and package command, then configure one minimal web workflow that supplies the app's required environment values. Avoid restructuring the imported project or creating duplicate services.