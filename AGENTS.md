# Wander, for agents

Read `CLAUDE.md` first: it guides every agent working here, Codex included, and holds the layout,
commands, hosting, data and writing rules. `docs/PRD.md` says what Wander is and why.
`docs/design/streaming.md` is the architecture; its owner decisions, at the end, are settled.

## Taking a task

Take work directly from the owner or from a brief. Use a dedicated branch and worktree.
The agent doing the work can design, implement, render, review and refine it directly with the
owner. Use the PRD and the settled design decisions to guide the work.

- Keep to the agreed scope, and list anything else you notice in your handoff.
- Commit on your branch in small conventional commits (`feat(app): ...`, `fix(pipeline): ...`),
  each with its tests passing. Either Codex or Claude can push the branch, open the pull request,
  review the changes and merge once CI passes.
- End with a handoff: what changed and why, the commands you ran and their results, what you could
  not run, and each decision you made that the design doc does not already settle.

## Checks

While you work, `npm run check` runs the checks scoped to your change. Before handoff run
`npm run lint`, `npm test`, `npm run build`, `uv run pytest` and the ruff checks. Run e2e only
as `npm run e2e[:gpu] -- <args>` to take the machine-wide lock. CI runs SwiftShader e2e.
The person or agent pushing runs `npm run gate` on the committed tree first.

For visual work, inspect real browser renders on the Mac's GPU, refine the design and share
representative views with the owner. Use the local builds for design and the fixture for tests.
If a sandbox blocks a local server or GPU check, use the environment's permission mechanism.
If the check remains unavailable, include the command and what still needs verification.

## Standing rules

- **One crafted instrument.** Everything a visitor sees belongs to the brass orrery: the walk's
  tokens in `app/src/story/ui/tokens.css`, Libre Baskerville and Source Serif 4, brass, vellum and
  garnet surfaces, engraved small caps, lamp-lit grain. The target is the live walk,
  `docs/reference/ui-inspo.jpg`, the spike shots beside it and the v1 set in
  `docs/design/concepts/2026-09-25/`; `docs/design/concepts/README.md` says what the other sets
  explore.
- **The simplest visible version first.** Build what a visitor sees or what a real bug needs, and
  add proof machinery only where a render or a failure shows the need.
- **A test over thousands of cases asserts once.** It checks each case in plain code, collects the
  failures and asserts that none were found and that it checked any: an expect per case costs
  seconds on a loaded Mac.
- **Either agent can release Wander.** Use local builds and the fixture during development.
  For a release, either Codex or Claude can publish data to R2 with `npm run publish-data`,
  commit the generated release and deploy through Cloudflare Pages. Follow the hosting and
  credential instructions in `CLAUDE.md`. Verify the public site after deployment.
