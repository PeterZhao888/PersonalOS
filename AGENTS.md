# PersonalOS

- Read PROJECT.md before changing product behavior. Keep the Chinese-first desktop interface and the independent World & Markets pane.
- Keep personal data in SQLite behind typed Rust commands. Put quote cache and provider preferences in a separate database. Use numbered transactional migrations and parameterized SQL.
- Keep personal records, credentials, databases and exports out of source control. Demo globe cities are in-memory fixtures.
- Bundle verified globe resources locally and record provenance in docs/asset-licenses.md. Preserve the WebGL fallback and reduced-motion behavior.
- Keep the personal workspace usable offline. Optional market requests stay in Rust provider adapters. Keep development and test runs isolated from real databases and credentials.
- Run npm run check, npm test, npm run build and npm run test:e2e for frontend changes. Run cargo test --locked --manifest-path src-tauri/Cargo.toml when changing Rust or migrations.
