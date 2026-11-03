# Manus Support Knowledge Base — plan

## Product approach
A responsive internal support console that combines a high-signal operational homepage with a searchable article library and four small agent utilities. The frontend is React/Tailwind in the managed web-db-user starter; the initial knowledge content is curated from the Google Drive text exports collected under `/home/ubuntu/kb_sources/text` and represented as traceable source-backed article records in the client.

## Design direction
- **Aesthetic options:** editorial operations desk (0.06); dark command center (0.04); quiet Swiss documentation (0.08).
- **Chosen movement:** editorial operations desk — calm, paper-like surfaces with a navy ink rail, amber exception markers, and a small set of dense but scannable information blocks.
- **Core principles:** source-first; route by decision; surface non-negotiables; every action should reduce ticket handling time.
- **Color philosophy:** warm ivory and cool slate keep long reading comfortable; Manus navy signals system authority; amber is reserved for policy exceptions and mandatory warnings.
- **Layout paradigm:** fixed rail + fluid workbench, with a feature ribbon at the top of the workbench and stacked reading/tool panels rather than a generic centered dashboard grid.
- **Signature elements:** numbered step markers, amber “non-negotiable” rails, and source chips that keep traceability visible.
- **Interaction philosophy:** fast filtering, progressive disclosure, and copy-first utility actions; no interaction hides the underlying policy context.
- **Animation:** restrained 150–220ms fades/slides for result updates and mobile drawer transitions; no looping decorative motion.
- **Typography:** Inter for UI and IBM Plex Mono for source IDs, error codes, and note previews.
- **Brand essence:** the support team’s operating desk — decisive, traceable, practical.
- **Brand voice:** “Route the case, then verify the evidence.” / “When the rule is strict, the UI should be unambiguous.”
- **Wordmark:** a compact “M/KB” stamp in the rail, with a vertical amber process marker.
- **Signature color:** Manus navy `#143A52`.

## Structure
- `client/src/data/knowledge.ts`: source-backed article, category, macro and tool data.
- `client/src/pages/Home.tsx`: app shell, search, article browsing, and interactive tools.
- `client/src/index.css`: visual system and responsive layout.
- `public/manus-routes.json`: route declaration required by Webdev.
- `app.config.ts`: project logo metadata.

## Behavior
Global search filters across title, category, summary, body, tags, and error codes. Sidebar changes the active category and scrolls the workbench to the relevant article group. Article cards expand in place. The Triage Wizard classifies technical bugs, AI capability limitations, product limitations, feedback, and billing/usage issues using the Drive routing rules. The Refund Calculator applies the sourced region/platform/timing policy and returns a cautious estimate based on purchase amount and unused credits. Macro cards replace `{{customer_name}}`, support copy to clipboard, and the Internal Note Generator produces a structured Intercom transfer note.
