# Rebuild the presentation assets

Source snapshot: main 3fa863f41c6dbe912b691b52bfb531b2a74c81e5. The scripts never edit product files or apply database migrations.

1. Provide a detached checkout through DINEFLOW_SOURCE. DINEFLOW_ROOT is the directory containing docs/presentation.
2. Provide the existing application dependencies for read-only React compilation and Playwright. research-assets.mjs reads all tracked source modules and caches original menu image URLs.
3. capture-product.mjs imports the original React components and uses separate local identity/cloud/API fixtures. It serves on 127.0.0.1:4187, accepts only fixture GET endpoints, and blocks external mutations. Data labels and image manifest disclose this isolation.
4. build-decks.mjs uses @oai/artifact-tool from the bundled runtime. Set DINEFLOW_RUNTIME and DINEFLOW_PRESENTATION_SKILL when paths differ. Syntax-check it before running. It writes candidates and validation receipts under .rebuild-check, editable PPTX files and preview PDFs under docs/presentation.
5. supporting-documents.mjs generates the coverage, brand guide and CV copy from the pinned snapshot. build-speaker-notes.py generates the Word notes from deck-content.json.
6. native-review.ps1 opens only task-generated files in separate Microsoft Office automation instances when Office is available, exports native previews/PDF, closes those documents without changing product data, and quits its own application instances.

The authoring runtime is separate from application package.json. Do not commit node_modules, credentials, local databases or generated app bundles. Read the source inventory and research evidence before updating claims for a new commit.
