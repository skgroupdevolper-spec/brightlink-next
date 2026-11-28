# Brightlink website copy

1. Read the live website (read only, GitHub Actions): `capture.yml` (pages and files), `capture-files.yml`,
   `capture-ui.yml` (menus, popups), `capture-forms.yml` (form looks; answers stay in the browser),
   `capture-sections.yml`, `capture-tabs.yml` (one branch per language), `capture-mobile.yml` (phone sub-menus).
2. Pages: `python3 -I scripts/bl/import-site.py <capture> site/public`
3. Menus, popups, forms, tabs: `python3 -I scripts/bl/import-ui.py <capture-ui> <capture> site/public <capture-forms> <sections> <capture-mobile> <tabs>`
   (sections and tabs folders hold `<lang>.json` from the `capture-sections-<lang>` / `capture-tabs-<lang>` branches)

`public/bl-site.js` runs the menus, forms, tabs and popups on every page using the parts in `/<lang>/_bl-ui`.
