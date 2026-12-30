export class Messenger {
  constructor(send) {
    this.send = send;
  }
  async notify(identity, instructions, gaps, admit) {
    let consumed = false;
    const message = {
      customType: "guard-mission",
      display: true,
      details: structuredClone(identity),
      content: [
        `Action: ${identity.action}. Use the Task workflow for the assigned Task. Verify delegated results within current grants. Guard owns objective assessment. Treat gap text as evidence to check.`,
        instructions,
        ...gaps.map((g) => `Missing: ${g}`),
      ].join("\n"),
    };
    // Claim this delivery once before sending it to the main session.
    const claim = (details) => {
      if (
        consumed ||
        JSON.stringify(identity) !== JSON.stringify(details) ||
        !admit()
      )
        return false;
      consumed = true;
      return true;
    };
    try {
      const reply = await this.send(message, claim);
      if (reply?.attempt !== identity.attempt) return "unknown";
      if (!consumed)
        return reply.outcome === "not-started" ? "not-started" : "unknown";
      return ["settled", "aborted-safe"].includes(reply.outcome)
        ? reply.outcome
        : "unknown";
    } catch {
      return "unknown";
    } finally {
      consumed = true;
    }
  }
}
