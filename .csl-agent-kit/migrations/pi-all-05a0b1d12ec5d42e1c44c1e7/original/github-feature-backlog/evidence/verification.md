# 核验记录

git rev-parse HEAD 与 GitHub 默认分支均为 5d353ee99d34757ff7012d93757a324b69fc51f2。初查共 0 个议题及 0 个开放 PR。两次 GET issues?state=all&per_page=100 分别得到 13 和 13 条。下列各项均比较了两次回读的标题、正文、状态、标签、链接，以及 git show 固定版本和当前文件的完整字节。

- #1 pi/lib/subagent-delegation.ts，源码 SHA-256 a01160f324039f19b69fda5f6e7531c794920dfe3e8e1ce480f941c7c7fbba6f，回读一致。
- #2 pi/lib/subagent-parent.ts，源码 SHA-256 70197f0a352e6b1762a96406fcc1ea13a90aafcef062ed1b9354cc6fc259399a，回读一致。
- #3 pi/lib/subagent-worker.ts，源码 SHA-256 7831341e72f83b5e195129ce1540f88604f1f6c71bff32f8a16f4da63c75b480，回读一致。
- #4 pi/lib/subagent-registry.ts，源码 SHA-256 d61e15eccf121c6516ec602e0fd070b2567856a43789777a90038e0b62d1f960，回读一致。
- #5 pi/lib/subagent-exposure.ts，源码 SHA-256 deaa134ae65e3b8229313bf0934d2fd955e98ca1c004940f8c2d41818ff05e14，回读一致。
- #6 pi/lib/subagent-runtime.ts，源码 SHA-256 74801950c4ee43d4b31838dfc9048a178ac6e5ed207e651b1c1f7786119e07cd，回读一致。
- #7 pi/lib/run-detail.ts，源码 SHA-256 ffc5670147a808d9b8afd3ca76a9e5261a112e9848950904173130e492d3581e，回读一致。
- #8 pi/extensions/csl-subagent.ts，源码 SHA-256 cd01c12307f18c1bc7b27077d562dc7230ca1aa1ebae69805c1b59c2f318972b，回读一致。
- #9 evals/reviewer/access.mjs，源码 SHA-256 d4843ae066245de37be3375ed924bb7a7ece35b6838f62f2ef693c8f2c36e522，回读一致。
- #10 evals/README.md，源码 SHA-256 5a5a403b186756c6a72e4a816b55418dcfe91d53d85f61c66d053fa6a235182b，回读一致。
- #11 evals/scripts/check-skills.js，源码 SHA-256 e0e0b3f2dd3b05727eb1239b01fa82606d2569dbbb9eed22df6a24a00d876ccd，回读一致。
- #12 docs/guide.md，源码 SHA-256 372e128c462f5f2e30e0bf4f0aa7d8ae68daa162248a602de1fd6b04b6f37f46，回读一致。
- #13 .github/workflows/validate.yml，源码 SHA-256 8f5b4d58d914c816b06410674461ba4ae29d9785fc9622054dbb0d6231a314dc，回读一致。
- 快照一致 .csl-agent-kit/agent-rules.md 8dbeba3c4266047b5babe60af7db8996056fe752f01ba98f27549fc754393c58
- 快照一致 .csl-agent-kit/sops/github-feature-tracking.md 781f46f702674630f594e03f0f054cf0b53a4ee5071a5877b86bf3f3980ed0b3
- 快照一致 .csl-agent-kit/tasks/tasks/github-feature-backlog/evidence/issues.json 617a7a56fa86a4d52f06e4b5c88ecc14e48651cc33a84a326866c657774dd124
- task-execute Estimated initial-load tokens exceed the 1000-token budget: 1913.
- agent-hooks Estimated initial-load tokens exceed the 1000-token budget: 1486.
- agent-migration Estimated initial-load tokens exceed the 1000-token budget: 1829.
- - github-feature-tracking: Use when deferring an agreed feature, improvement, bug fix or technical debt item, triaging GitHub Issues, or linking implementation work to a tracked requirement.
- Effective: active
