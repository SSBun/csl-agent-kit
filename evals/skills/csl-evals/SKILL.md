---
name: csl-evals
description: Maintain CSL Agent Kit repository evaluations. Validate the skill package, run the skill quality gate, check routing fixtures and context budget, generate evaluation contracts, run authorized eval unit tests, or score observed skill behavior. Exclude end-user skill creation and unrelated project tests.
---

# CSL Agent Kit evaluations

Use the repository root. Read `evals/README.md` for formats and scope. Keep the routing examples in `evals/trigger_cases.json` aligned with `evals/semantic_config.json`.

- Run `node evals/scripts/evals.js check <skill-dir>` after each package change. For broad changes use `node evals/scripts/evals.js validate`. Fix failures and report relevant warnings.
- Run `node evals/scripts/evals.js contract <skill-dir>` to inspect the local oracle. Use `prepare` with the same argument for blind requests. Keep expected outputs out of model input. Add reviewed fixtures when coverage is missing.
- Run `node evals/scripts/evals.js unit` only when the user explicitly requests unit tests. Never start model calls from these commands.
- Use `node evals/scripts/evals.js score <skill-dir> <observations.json>` with independently collected observations. Report source, coverage, misses and limits. Label synthetic data. Do not infer effectiveness from static checks or fixture replay. Keep private transcripts, credentials and reasoning out of observations.
