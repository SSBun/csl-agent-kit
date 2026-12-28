# 功能追踪筛查范围

基线为 `5d353ee99d34757ff7012d93757a324b69fc51f2`。在创建本次 Task 前取得 930 个唯一 ID。读取每份 JSON，含迁移的 origin，检查状态、任务目标和延后字样。此表记录筛查及候选处置，不代表逐条重新验收或证明没有遗漏。

## 来源与处理

- 会话中同意追踪的 11 项依次对应 #1 至 #11。见同目录 [议题清单](issues.json) 的固定版本入口和验收要求。
#12 源自指南第 165 行与 subagent-delegation.ts 第 69 至 79 行的差异。#13 源自 evals-system E7 与 validate.yml 的 preview 步骤。
- subagent v4 的权限与委派对应 #1 至 #9 及 #12。现有 exposure 过滤、父代理文件请求和 Worker 编辑升级不重复立项。
- evals-system v1 的输出管理、评测维护和准入对应 #9、#10、#13。#11 是三个技能包的独立预算检查结果。
- task-system-v2 v2 已有统一入口、依赖图和验收存储。guard-execution-system v1 与 guard-ui-design v1 有状态、执行周期及预览入口，预览不自动成为实施需求。layered-memory-system v1 的历史设计与当前知识检索、版本记录并存。未从这些提案单独确认其他已同意且仍缺失的功能。
- GitHub 初查无既有议题或开放 PR。发布后两次按标题、正文、标签、状态、URL 对照；13 个不同标题均开放。

## 候选复查

- `task-layer-refactor`　已提交分层实现，记录停在独立审查
- `commit-session-alias`　本地模板已写入，停在审查
- `panel-language`　记录中已修复并重验
- `interim-progress-design`　设计与执行分开，现有 task checkpoints 已提供分步进度，未确认新缺口
- `commit-and-publish-csl-agent-kit-20260911`　一次发布流程
- `design-recall-first-memory-index`　检索设计与现有 retrieval 代码分开，未确认新缺口
- `implement-pi-quick-command`　明确排除的 Codex 入口
- `implement-task-summary`　后续建议为摘要字段说明
- `plan-guard-state-reconciliation`　历史故障复核建议，缺当前复现证据
- `task-artifacts-directory-link`　历史目录方案，当前已有 task-artifacts.ts 及项目产物页
- `task-state-transition-diagram`　图示中假设性建议
- `write-memory-system-design`　文档要求区分完成程度，未直接指定未实现功能

## 其余记录按原始状态分组

下列记录没有筛出可单独发布的新需求。已完成记录不能单凭标题推断缺口；旧进行中、阻塞及未知状态须有当前实现差距和明确的产品范围。个人环境、发布动作、演示和撤销项不直接建单。

### completed（742）

fix-ci-skill-manifest、code-first-project-rule、commit-visible-local-work、local-eval-outputs、commit-memory-session、delegation-ownership-rule、memory-versioned-update、reviewer-project-read
delegated-call-prompts、global-memory-hybrid、memory-review-hybrid、memory-candidate-recheck、memory-scope-tabs、memory-actionable-footer、binary-review、middle-subagents
adjacent-proposals、compact-task-progress、task-layer-e2e、orchestration-guidance、task-layer-design、delegation-ab-extension、delegation-dimensions、delegation-ab
panel-runtime-activity、delegation-cost-evals、dispatch-live-pilot、isolated-dispatch-runner、dispatch-collector、subagent-dispatch-baseline、fix-subagent-panel-reconcile、subagent-live-eval
subagent-reliability、archive-eval-intermediates、improve-parent-channel、guard-subagent-audit、clean-subagent-engine、adaptive-task-progress、reviewers-after-session-refactor、panel-number-separator
panel-number-colors、subagent-markdown-roles、subagent-capability-exposure、subagent-memory-access、panel-task-proposal-number、panel-running-spinner、subagent-session-rollout、panel-lifecycle
subagent-session-worker、subagent-session-explorer、panel-columns、subagent-session-foundation、compare-pi-session-engines、commit-adaptive-overview、adaptive-task-overview、subagent-default-sixteen
reviewer-capability-benchmark、guard-cycle-reconnect、harden-subagent-load、stress-subagent-runtime、memory-knowledge-properties、refresh-task-runtime、memory-knowledge-tab、panel-inner-progress
running-panel-steps、memory-pinned-state、memory-tab-stats、implement-plan-tab、task-panel-memory-tab、artifacts-tab、artifacts-panel、finish-artifact-migration
migrate-task-artifacts、redesign-plan-tab、merge-plan-execution、task-local-artifacts、memory-default-background、artifact-reading-study、compact-memory-ui、silent-memory
memory-panel-reload、memory-permission-bar、proposal-binding-metadata、memory-parsing-logs、interim-progress、proposal-overview-label、pi-recover、panel-agent-column
pi-ctrl-super-p、panel-status-text、panel-tp-labels、session-task-numbers、reviewer-paper、merge-proposal-tabs、memory-compact、hard-review
memory-toolbar、session-subagent-rows、memory-llama-default、six-proposal-rows、flash-budget、project-proposal-column、memory-runtime-bench、session-proposal-list
flash-multipass、overview-steps、reviewer-multipass、settings-memory-tab、task-outcome-view、live-workflow-panel、reviewer-strategy-study、workflow-preview-samples
luna-output-ablation、execution-monitor-design、proposal-resource-preview、async-holdout、proposal-task-keys、unified-candidate-read、click-reference-task、proposal-system
implement-candidate-overlay、default-expand-implementation、toggle-implementation、candidate-overlay-bench、workflow-overview、luna-review-completion、proposal-tags、implement-role-review-core
trace-reviewer-architecture、inner-reviewer-design、task-open-status、topic-value-review、task-detail-back-stack、execution-blocks、plan-execution-groups、graph-status-badges
inline-current-status、complex-workspace-preview、reviewer-suite、colored-task-sections、align-current-headings、current-section-spacing、task-planning-copy、animate-plan-branches
draw-task-dag、complete-record-structure、remove-task-self-assessment、import-project-history、migration-analysis、activate-iso-memory-prompt、adapt-guard-overlay-to-goal-mode、adapt-pi-file-tools-for-triggerify
add-built-in-app-icon-styles、add-builtin-full-path-agent-rule、add-glm5-2-model-preset、add-guard-status-bar-entry、add-pi-guard-session-command、add-pi-model-thinking-presets、add-pi-task-target-confirmation-ui、add-session-task-focus
add-ste100-writing-sop、add-task-focus-read-mode、add-task-review-stall-protection、add-task-target-confirmation-rule、add-task-target-magic-word、add-triggerify-description、add-triggerify-typora-todo-hook、adversarial-memory-prompt
agent-memory-dashboard-command、align-task-state-transitions、analyze-adhd-skill-contract-integration、analyze-agent-sops-entry、analyze-code-review-graph、analyze-current-task-system、analyze-current-task-target-alignment、analyze-memory-task-failures
analyze-project-learn-prd、analyze-target-confirmation-levels、analyze-task-skill-workflow、analyze-task-workflow-optimization、apply-guard-status-icons-and-colors、archive-deliberate-adversarial-review、archive-memory-three-questions、archive-task-system-flow-conversation
assess-codex-tui-task-panel、assess-pi-sdk-subagents、assess-shared-sop-fts、assess-subagent-compaction、assess-subagent-write-design、audit-all-local-changes、audit-all-skill-portfolio、audit-local-hook-config
audit-task-agent-skill-language、auto-migrate-invalid-workspace-context、bootstrap-subagent-runtime、brainstorm-triggerify-name、brighten-guard-preview-message-icons、builtin-local-link-target、builtin-skills-english-rule、cab-luna
cab-luna-protected、change-guard-command-shortcut、check-memory-runtime-health、clarify-new-task-boundary、clean-orphan-hook-artifacts、clean-workspace-preview、clickable-memory-dashboard-label、close-adversarial-deliberate-gaps
collapse-guard-chat-details、commit-all-and-list-local-skills、commit-all-local-changes-20260828、commit-all-local-changes-20260829、commit-all-local-changes-20260831、commit-all-local-changes-20260901、commit-all-local-changes-by-concern、commit-and-refresh-current-skills
commit-context-bootstrap-changes、commit-current-changes-by-concern、commit-current-local-changes、commit-current-local-changes-by-concern、commit-current-worktree、commit-fast-update、commit-guard-only-commit、commit-guard-status-lines
commit-guard-ui-optimization、commit-inline-review-and-guard、commit-local-changes、commit-local-changes-20260915、commit-local-changes-by-concern、commit-local-feature-groups、commit-perch-current-changes、commit-release-and-install-guide
commit-task-mode-changes、compact-git-clean-status、compact-memory-agent-output、compact-memory-status、compact-task-mode-footer、compact-task-panel、compact-task-status、compare-concept-metro-skill-sop
compare-guard-subagent-architecture、compare-layered-agent-memory-stacks、compare-memory-index-strategies、configure-astra-context-1050k、configure-glm-5-3-flash、configure-guard-in-chat、confirm-task-target-with-one、convert-ste100-issue9
create-agent-guard-skill、create-apple-notes-html-sop、create-concept-metro、create-conversation-archive、create-csl-skills-github-remote、create-csl-tasks-system、create-deep-explore-skill、create-skill-quality
create-tldr-skill、csl-agent-kit-presentation-template、csl-settings-overlay、csl-task-overlay-extension、current-plan-graph、dashboard-collapse-secondary-sections、dashboard-colorful-terminal-design、dashboard-current-memory-library
dashboard-default-memory-changes、dashboard-memory-change-summary、dashboard-memory-scope-filter、dashboard-newest-memory-file-changes、dashboard-render-memory-details、dashboard-view-floating-window、dashboard-workspace-memory-cards、ddd-agent-development-sop
decide-task-review-grading、deep-explore-brooks-lint、default-combined-agent-migration、default-deepseek-flash-low、default-first-guard-name、default-guard-and-built-ins-to-english、deliberate-task-target-bypass、demonstrate-guard-delegated-instruction
deprecate-analyze-project-skill、deprecate-release-skill、design-settings-tabs、design-task-maintenance-skill、design-task-target-alignment-evals、design-task-target-guard-levels、design-triggerify-rfc、diagnose-ci-47792641414
diagnose-guard-check-now-history-loop、diagnose-guard-english-supervision、diagnose-guard-history-timeout、diagnose-guard-idle-on-main-block、diagnose-guard-needs-attention、diagnose-guard-preview-parity、diagnose-guard-question-routing、diagnose-guard-read-only-overlay
diagnose-invalid-project-core-report、diagnose-missing-task-focus-display、diagnose-pi-session-tools、diagnose-pi-workspace-file-error、diagnose-yunxiao-mqtt-subscription-failure、diagram-topic-multiplatform-workflow、dispatch-real-subagents-in-adversarial-skills、document-current-pi-environment
document-pi-task-system-workflow、document-ponytail-plugin、document-skill-quality-scorecard、download-ste100-latest、enable-guard-chat-responsibility-updates、enable-guard-session-lifecycle-controls、enforce-chinese-tab-title-output、english-built-in-rules
english-execution-evidence-rules、evals-delivery、evals-foundation、evals-live-pilot、evals-pi-comparison、evals-pipeline、evals-registry、evals-verdict
evaluate-user-memory-topics、exempt-test-evidence-commit、expand-concept-metro-technical-article、expand-memory-workspace-concurrency、expand-readme-badges、explain-guard-target-loop、explain-memory-architecture、explain-pi-subagents-html
explain-task-system-flow、extend-agent-migration-memory-support、extend-fast-plugin-ultrafast、extend-task-maintenance-architecture-migration、fast-command-options-menu、file-based-review-report、fix-agent-hooks-test-cleanup、fix-agent-hooks-unit-test-regressions
fix-all-local-review-findings、fix-cli-install-and-task-overlay-refresh、fix-codex-hooks-ci-contract、fix-codex-unrecognized-config、fix-contextual-tab-title-summary、fix-contract-delegation-assertions、fix-github-build-before-4-1-0、fix-install-script-closing-shell
fix-local-hook-config-issues、fix-local-review-and-commit、fix-memory-characters-runtime、fix-memory-failed-batches、fix-memory-footer-colors-layout、fix-memory-processing-blocked、fix-memory-scope-collision、fix-orphaned-connector-tab-title
fix-pi-context-hooks-module-paths、fix-pi-render-ansi-conflict、fix-pi-title-dispatch-timeout、fix-redundant-task-target-confirmation、fix-selected-audit-findings、fix-task-browser-size、fix-task-overlay-crash、fix-task-target-presentation-after-contract-refactor
fix-yunxiao-daemon-lifecycle、flatten-csl-tasks-into-meta、folder-reorganize-skills、fork-language-tutor、generate-full-standard-task-record-example、generic-user-memory-topics、grammar-compact-cells、grammar-delete-record
grammar-emphasize-sentence、grammar-remove-detail-metadata、grammar-sentence-first、grammar-show-words、group-alignment-changes-commits、group-commits-by-concern、group-current-local-changes-into-commits、group-local-changes-by-concern
group-local-changes-into-commits-20260903、group-local-changes-into-commits-20260908、guard-chat-command-autocomplete、guard-check-now-command、guard-header-four-designs、guard-overlay-html-redesign、guard-preview-command-completion、guard-preview-message-gallery
guard-preview-signal-rail、guard-status-lines、guard-terminal-prototype、guide-sop-route-keywords、handle-yunxiao-check-business-errors、harden-ansi-render-guidance、illustrate-concept-metro-article、implement-code-inline-review
implement-p3-subagents、implement-pi-reviewer、implement-pi-session-guard、implement-recall-first-memory-index、implement-task-review-grading、implement-task-storage-v2、implement-task-target-alignment-evals、implement-triggerify-skill
improve-cli-help-version-check、improve-sop-search-recall、improve-task-target-display-format、inherit-task-plan-target-acceptance、inner-scope-simple-rules、inspect-agent-migration-skill、inspect-memory-design、inspect-memory-record-filtering
inspect-pi-task-panel-storage、inspect-skill-guard-prompts、install-super-agent-via-cli-and-retire-skill、install-xcodebuildmcp-pi、integrate-persistent-topics、internal-evals、introduce-concept-metro-article、investigate-disable-memory
investigate-memory-characters-warning、investigate-sop-search-recall、iso-core-concept-notes、iso-memory-record-prompt、isolate-memory-formation、legacy-20260716-019、legacy-20260716-020、legacy-20260716-021
legacy-20260717-018、legacy-20260719-005、legacy-20260719-006、legacy-20260719-007、legacy-20260719-008、legacy-20260719-009、legacy-20260719-010、legacy-20260719-011
legacy-20260719-012、legacy-20260719-013、legacy-20260719-014、legacy-20260719-015、legacy-20260719-016、legacy-20260719-017、limit-tasks-command-to-20、local-markdown-link-style-three
localize-project-readme、make-perch-settings-window-resizable、make-task-overlay-links-clickable、make-task-review-explicit-only、make-task-target-visible、make-tasks-command-links-clickable、manually-dispatch-guard-instruction、memory-agent-decision-visibility
memory-agent-live-details、memory-backend-apis、memory-batch-conversation-view、memory-bitemporal、memory-chip-list-format、memory-commit-only-history、memory-context-lessons-bcp14、memory-current-files-only
memory-dashboard-model-provider、memory-dashboard-sidebar、memory-dashboard-stable-port、memory-discard-invalid-backlog、memory-embedding-lifecycle、memory-eval-baseline、memory-evaluation-and-evolution、memory-file-count-budget
memory-formation-evaluation、memory-formation-robustness、memory-full-fifteen、memory-graph-benchmark、memory-hybrid-search、memory-incremental-index、memory-library-group-cells、memory-measured-improvements
memory-multi-query、memory-retrieval-quality、memory-safari-direct-link、memory-selection-comparison、memory-seven-day-context-badges、memory-shorthand-distillation、memory-special-files-first、memory-sqlite-lpg
memory-status-window-icon、memory-temporal-corrections、memory-topic-organization、memory-v2-implementation-report、memory-workspace-concurrency、merge-code-review-skills、merge-tldr-explore-skills、migrate-app-icon-sop
migrate-claude-agent-hooks-plugin、migrate-concept-metro-to-sop、migrate-native-short-reader-tasks、migrate-pi-sop-candidates-to-agent-hooks、migrate-project-sop-directory、migrate-workspace-task-storage、move-agent-rules-to-super-agent、move-git-conflict-to-dev
move-platform-sops-to-user、move-task-context-and-lessons-to-meta、move-zhihu-to-deprecated、open-guard-overlay-from-status、optimize-adversarial-review-gate、optimize-agent-sops-entry、optimize-analyze-project、optimize-deliberate-runtime-contract
optimize-task-review-self-check-and-independent-review、optimize-task-skill-context、optimize-task-target-alignment、optimize-task-workflow、optimize-tasks-directory-structure-plan、optimize-workspace-capture-lessons、optimize-workspace-context-system、optimize-workspace-lessons-prevention
optimize-workspace-maintain-context、optimize-workspace-workflow-gates、optional-subagent-review、organize-guard-ui-design-topic、panel-agent-activity、panel-plan-lines、panel-task-click、persist-task-review-reports
pi-git-status-client-link、pi-git-status-command-click、pi-memory-full-label-link、pi-only-framework、pi-panel-index-links、pi-readonly-subagents、pi-status-colors-memory-queue、pi-task-mode-status
pi-task-mode-status-brackets、plan-queue-alignment-and-task-display、plan-shared-task-target-protocol、prefer-overlay-for-guard-chat、prepare-csl-agent-kit-4-0-0、prepare-csl-agent-kit-4-1-0、present-review-dialogue-clearly、preserve-yunxiao-git-upstream
prevent-compaction-session-title-update、prevent-yunxiao-existing-mr-push、preview-guard-goal-execution、preview-guard-overlay-components、preview-guard-status-icons-and-colors、principle-md-complete-doc、principle-md-design-principles、principle-md-meta-workflow-focus
principled-adversarial-review、prioritize-autojump-csl-agent-kit、proactive-memory-maintenance、proactive-task-progress-updates、promote-guard-overlay-design、promote-task-context-and-lessons、protect-pi-writes、publish-csl-agent-kit-4-0-0
publish-csl-agent-kit-4-1-0、publish-language-tutor-changes、publish-new-production-version、publish-perch-0-2-0、publish-perch-minor-version、publish-readme-skill-split、push-readme-changes、recent-session-tasks
recommend-smarter-l2-task-target-guard、reconcile-readme-builtin-skills、record-memory-goals、recover-failed-memory-batches、recover-legacy-auto-review、recover-project-index-stale-lock、recursive-sop-discovery、redesign-adversarial-discuss-workflow
redesign-guard-supervision-overlay、redesign-tasks-artifact-folders、refactor-github-readme、refactor-memory-formation-retrieval、refactor-super-agent-workspace-workflow、refactor-triggerify-architecture、refine-target-check-prompts、register-orca-workspace
release-csl-agent-kit-3-2-0、release-csl-agent-kit-4-1-0、remove-all-mattpocock-skills、remove-csl-agent-memory、remove-guard-reason-disclosure、remove-interface-yaml-metadata、remove-invalid-mytwitter-task-records、remove-legacy-project-memory-files
remove-pi-goal-list-loop-audit、remove-pi-task-target-confirmation-ui、remove-redundant-install-confirmation、remove-task-file-change-notice、remove-third-party-grills-add-task-grill、remove-workspace-workflow-evals、remove-yunxiao-zip-review-script-design、rename-adversarial-deliberate
rename-agent-tool-family、rename-conventions-to-standing-orders、rename-project-csl-agent-kit、rename-same-page-to-align、rename-simple-rules-to-agent-rules、rename-task-core-lib、rename-task-workflows、rename-tasks-cli
rename-test-triage-to-bug-fix、rename-workspace-context-skill、rename-workspace-context-to-task-context、rename-workspace-lessons-skill、rename-workspace-lessons-to-task-lessons、repair-codex-marketplace-config、replace-code-review-with-task-review、replace-pi-example-subagent-extension
replace-super-agent-with-injected-contract、require-task-focus-emission、require-task-review-loop、require-tasks-for-all-file-edits、research-agent-memory-references、research-lesson-recording-formats、research-pi-simplify、research-pi-task
research-subagent-harnesses、research-task-record-format、resolve-agent-rules-review-findings、response-local-path-format、restore-task-target-goal-recheck、restore-workspace-workflow-guidance、restrict-target-confirmation-explanations、retain-last-perch-parsed-content
retire-analyze-and-unify-tldr、retire-deep-explore、retire-standing-orders-skill、retire-tips-and-add-conventions-skill、reuse-completed-guard-for-new-supervision、review-guard-inner-commands、review-session-task-target-alignment、rewrite-git-conflict-skill
rewrite-icon-generation-skill-plan、rewrite-triggerify-skill-guidance、rewrite-workspace-capture-lessons、run-task-target-alignment-eval-luna、save-code-review-graph-map-to-wiki、save-concept-metro-mywiki、save-deliberate-results、save-pre-audit-fix-baseline
scope-review-and-task-records、separate-public-personal-components、separate-sop-content-from-maintenance、session-only-task-details、session-task-header、session-titles-chinese、set-review-model-sol-low、settings-english-auto-apply
show-guard-message-timestamps、show-guard-subcommands、showcase-guard-readmes、simplify-adversarial-review-report、simplify-safety-confirmation-output、simplify-ste100-dictionary-json、simplify-ste100-rules-markdown、simplify-task-confirmation-copy
simplify-task-target-alignment-design、split-commit-guard、split-language-tutor-commits、split-task-records、stabilize-pi-task-panel-position、standardize-built-in-skill-english、standardize-context-bootstrap、standardize-task-index-prompt-format
standardize-task-status-english、stop-default-super-agent-replacement、stream-install-logs-in-realtime、strengthen-inline-review-commit-guard、structured-task-cutover、subagent-archive-restore、subagent-background-management、subagent-context-compaction
subagent-lifecycle-storage、subagent-p5-2、subagent-p5-3、subagent-p5-4、subagent-p5-5、subagent-p5-6、subagent-p5-7、subagent-p5-8
subagent-p5-delivery、subagent-p5-foundation、subagent-p5-spec、subagent-parent-communication、subagent-result-delivery、subagent-review-integration、subagent-session-continuation、subagent-session-ownership
subagent-session-persistence、subagent-spec、subagent-storage-cleanup、subagent-virtual-workspace、subagent-workspace-access、support-project-level-sops、suppress-task-internal-explanations、sync-user-sops-rule
task-browser-markdown、task-browser-mouse、task-capability-preflight、task-completion-self-assessment、task-confirm-autonomous-mode、task-contract-dedup、task-evidence-tools、task-execution-log
task-finalize-low-risk、task-name-resolution、task-paused-portable-resume、task-record-before-preparation、task-recovery-navigation、task-sabc-assessment、task-score-record-only、task-solo-mode
task-target-color-rendering、test-analyze-project-zhshortstory、test-commit-guard、test-target-confirmation-sessions、test-task-target-prompt-p0、topic-shared-resources、translate-yunxiao-runtime-contract、triggerify-inner-hook-config
trim-guard-panel-report、trim-readme-badge-groups、unblock-filio-memory-source-migration、unify-agent-rules-storage、unify-guard-overlay、unify-kit-storage-specs、unify-task-agent-panel、update-brainstorming-plan-storage
use-english-guard-prompts、use-forked-language-tutor、verify-evals-offline、verify-p2-live、verify-p5-c2c、verify-pi-guard-overlay-design-feasibility、verify-real-pi-subagents、verify-scenario-execution-evidence
verify-subagent-live-p4、visualize-task-recovery-workflow、warn-legacy-agent-rules、workspace-widget-preview、write-csl-agent-kit-task-talk-outline-mywiki、write-task-target-alignment-report

### unknown（108）

add-colors-to-npm-cli-output、add-pi-tips-and-sop-lifecycle-hooks、baoyu-skills-wiki-collection、beautify-npm-cli-install-output、brainstorm-stronger-tips-compliance、clarify-caveman-and-ponytail-roles、codex-agents-concept-contract-test、codex-duplicate-skills-fix
commit-and-release-csl-agent-kit、csl-agent-kit-local-data-directory-rename、csl-agent-kit-renaming-execution、csl-agent-kit-renaming-plan、current-skills-audit、current-skills-optimization-implementation、current-skills-optimization-plan、default-npm-cli-output-to-color
dynamic-pi-skill-commands、figma-describe-hook、global-agents-rule-optimization、implement-stronger-tips-compliance、initial-repo-map-skill、initial-test-triage-skill、inject-may-agents-skill、inject-my-agents-name-fix
inject-my-agents-template-refresh、install-script-output-and-local-data-boundary、install-super-agent-instructions-globally、internet-research-popular-agents-and-skills、legacy-undated-022、legacy-undated-023、legacy-undated-024、legacy-undated-025
legacy-undated-026、legacy-undated-027、legacy-undated-028、legacy-undated-029、legacy-undated-030、legacy-undated-031、legacy-undated-032、legacy-undated-033
legacy-undated-034、legacy-undated-035、legacy-undated-036、legacy-undated-037、legacy-undated-038、legacy-undated-039、legacy-undated-040、legacy-undated-041
legacy-undated-042、legacy-undated-043、legacy-undated-044、legacy-undated-045、legacy-undated-046、legacy-undated-047、legacy-undated-048、legacy-undated-049
legacy-undated-050、legacy-undated-051、legacy-undated-053、npm-cli-interactive-installer-with-prompts、pi-fast-mode-extension、project-version-sop-completion-criteria、refresh-terminal-tab-title、release-skill-routing
remove-legacy-compatibility-from-csl-agent-kit-rename、remove-release-orchestrator-sop、remove-rtk-include-from-agents-template、remove-sop-create-language-limit、remove-super-agent-interface-folder、rename-inject-my-agents-to-super-agent、repo-map-component-summary、repo-map-deep-concepts-only
repo-map-example-format、repo-map-four-project-kinds、repo-map-glossary-correction、repo-map-multi-repo-root-detection、repo-map-objective-structure、repo-map-project-specific-formats、repo-map-remove-question-list、restore-local-agents-rtk-include
rewrite-swift-api-design-sop、sop-create-english-output-superseded、sop-create-good-example、sop-english-frontmatter、sop-example-agent-behavior-shape、sop-example-frontmatter-basic-info、sop-example-minimal-frontmatter、sop-example-modern-format
sop-files-audit、sop-hook-routing-hardening、sop-lessons-section-removal、sop-manager-design-cleanup、sop-manager-dynamic-user-sops、sop-manager-lessons、sop-manager-two-sop-types、sop-routing-index
sop-when-to-use-frontmatter、sop-when-to-use-strict-routing、ssbun-sop-storage、swift-api-design-sop-rewrite-from-wiki、task-file-newest-first-rule、test-triage-skill-subagent-audit、tips-agents-metadata-removal、tips-confirmation-guard
tips-length-guard、tips-skill、user-sop-migration、wiki-skill-collections-folder

### aborted（2）

add-task-status-minute-timestamps、analyze-project-skill

### blocked（44）

adjust-memory-content-limits、clean-guard-deliveries、compact-memory-before-budget-rejection、configure-reviewer-model-tui、decouple-csl-skills、deduplicate-user-agents-contract、diagnose-memory-link-footer、dispatch-guard-instructions-with-source-indicator
exploration-without-target-checkpoint、extract-csl-skills-repository、fix-guard-blocked-retry、fix-guard-message-rendering、fix-pi-subagents-pi-tui-resolution、fix-shadowrocket-fake-ip-fetch、fix-skill-audit-findings、grammar-records-preview
group-local-changes-20261109、guard-combined-chat-instructions、guard-intent-confirmation、guard-model-thinking-selector、guard-overlay-signal-rail、guard-resume-from-any-state、improve-guard-verification-scheduling、integrate-memory-task-entry
keep-guard-turn-on-overlay-close、local-cross-harness-memory-design、make-guard-drive-goal-to-completion、marine-icon-family-sop、migrate-mytwitter-task-storage、move-three-sops-to-user、optimize-context-lifecycle、persist-guard-goal-until-complete-or-stopped
plan-pi-sop-discovery-without-full-catalog、recover-guard-from-overlay、release-local-minor-version、run-task-target-alignment-eval-spark、separate-pi-session-start-and-prompt-submit、show-guard-chat-response-progress、simplify-guard-status-and-controls、slim-session-workflow-contract
standardize-existing-memory-stores、start-guard-supervision-from-message、sync-live-guard-with-preview、unify-guard-session-state

### in_progress（13）

cab-blind-review、clarify-topic-tasks-resources-spec、codex-task-status-line、commit-baseline-and-fix-skill-audit、decide-review-explanation-comments、diagnose-memory-agent-failures、inspect-local-changes、memory-temporal-formation
pi-topics-panel、plan-layered-memory-system、plan-pi-language-learning-macos-app、simplify-topic-lifecycle、test-session-task-focus-display

### pending（8）

compare-plan-modes、composable-task-system、deliberate-task-summary、design-pi-task-panel、investigate-task-target-guard-triggering、plan-commit-guard、plan-task-recovery-improvements、redesign-shared-requirement-pipeline

### cancelled（1）

guard-timer-observes-running-target
