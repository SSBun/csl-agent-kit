---
name: concept-metro
description: Explain unfamiliar concepts through a connected overview, glossary, distinctions, and recap.
when_to_use: Use when explaining an unfamiliar domain, complex system, technology stack, business process, or mechanism through connected concepts, or when the user requests Concept Metro.
version: 1.0
update_date: 2026-12-03
do_not_use_when:
  - The user only asks for a single term definition or a simple factual answer.
  - The task primarily requires code implementation or bug fixing.
  - The user specifies a different response format without requesting Concept Metro.
alwaysApply: false
---

# SOP: Concept Metro

Guide the reader through whole, parts, then whole again. Connect concepts first. Explain each role next. Finally, reconstruct the system. Show how the concepts work together.

## 1. Purpose

Help beginners understand several unfamiliar concepts through a connected framework they can revisit.

## 2. Scope

Apply to introductory explanations of unfamiliar domains, complex systems, technology stacks, business processes, or mechanisms. This includes finance, biology, business, and other nontechnical fields. Also apply when the user explicitly requests Concept Metro.

Exclude single-term lookups, simple facts, code implementation, and fault repair. Follow a user's requested format instead of forcing these four modules.

## 3. Use

1. Confirm that the explanation concerns cooperation between several concepts.
2. Select one mainstream path or concrete scenario. Do not cover an entire field at once.
3. Present the four modules below. Check relationships, term order, and scope.
4. Verify every completion criterion.

## 4. Rule Groups

### Expression

Use the four modules in order. Write direct, objective, precise, concise prose. Omit greetings and praise for the question. The metro metaphor organizes the explanation. It does not replace accurate domain facts.

Keep the established Chinese output labels below as presentation text. The operating instructions remain English.

### 1. Route Overview

Output label: `🚇 线路总览（主线串讲）`

Connect 8–15 core concepts in 1–2 coherent paragraphs. Show the full operating path or cooperation model. For a broad question, state the selected mainstream scenario here. For example, narrow cloud computing to deploying one Web application. Do not add unrelated terms to meet the count.

Use precise verbs and connectors to distinguish actual relationships:

- **Sequence:** One concept processes or hands off to another. Examples include browser requests, gateway routing, and backend handling.
- **Parallel or alternative:** State which concepts cooperate and which are optional choices. tRPC, REST, and GraphQL are examples. Do not make every option mutually exclusive.
- **Support or container:** Explain what supports what and where it runs. Docker packages an application and dependencies as an image. Node.js runs its JS/TS service, not every database or component.
- **Cross-cutting constraint:** State the stage and scope. TypeScript checks types during development. CORS restricts browser scripts reading cross-origin responses.

Do not invent every relationship for every scenario. Never turn all concepts into consecutive request-processing steps. Deployment tools, runtimes, and development constraints are not automatically request stages.

### 2. Station Glossary

Output label: `📍 站点图鉴（名词解释）`

List every overview concept in first-appearance order, once each. Do not introduce a separate concept system here.

Use 1–2 sentences per item: term, full form or Chinese name, core definition, and role in this scenario. Give a Chinese explanation for each English acronym on first use here. Include its full form when one exists. Do not invent expansions for brand names.

Explain the current responsibility. Exclude obscure history, low-level source details, and unrelated facts. Apply the same rules to nontechnical fields.

### 3. Transfers and Pitfalls

Output label: `🔄 换乘与避坑（易混辨析）`

Choose 2–3 easily confused pairs or groups from the overview. Explain each essential difference in one sentence. Prefer different abstraction levels, alternatives, or concepts often treated as equivalent. State whether they combine, substitute for each other, or have separate roles.

### 4. Destination Recap

Output label: `🎯 终点回看（一句话总结）`

Rebuild the whole system in one vivid, plain-language sentence. Add no new terms. Do not turn support relationships into sequences.

## 5. Conflicts and Exceptions

- Follow a narrower scope or another user-requested format. Do not expand merely to reach the concept count.
- For a broad topic, state the chosen scenario at the start. Clarify ambiguity only when it changes the explanation materially.
- If brevity conflicts with accuracy, retain necessary conditions and remove side branches. Preserve the difference between combination, alternatives, support, and sequence.
- Check uncertain domain facts. If verification is unavailable, state uncertainty. Do not invent definitions or a definite path.

## 6. Completion Criteria

- [ ] A mainstream scenario is clear, with all four modules in order.
- [ ] The overview connects 8–15 concepts in 1–2 paragraphs without padding.
- [ ] Actual sequential, parallel, alternative, supporting, and cross-cutting relationships remain distinct.
- [ ] Glossary items follow first appearance and use 1–2 sentences for definition and responsibility.
- [ ] English acronyms include Chinese explanations.
- [ ] The pitfalls module distinguishes 2–3 groups in one sentence each.
- [ ] The recap is one sentence, without new terms or distorted relationships.
- [ ] Expression is objective and compact. Facts and applicability were checked.
