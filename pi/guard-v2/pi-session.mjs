import { connect } from "./connect.mjs";

// Session must be exclusively owned by this host. The host supplies authorized
// facts, an isolated assessor, and a receipt based on the actual tool effects.
export function attachPi(session, host) {
  const { read, begin, receipt, watch } = host;
  return connect({
    ...host,
    subscribe(emit) {
      const detach = session.subscribe((e) => {
        if (
          [
            "agent_start",
            "agent_end",
            "tool_execution_end",
            "turn_end",
          ].includes(e.type)
        )
          emit(e);
      });
      const detachWork = watch?.(emit);
      return () => {
        detach();
        detachWork?.();
      };
    },
    read(query) {
      const facts = read(query);
      return { ...facts, idle: !session.isStreaming && facts.idle !== false };
    },
    async send(message, claim) {
      const { attempt } = message.details;
      if (session.isStreaming || !claim(message.details))
        return { attempt, outcome: "not-started" };
      begin(structuredClone(message));
      await session.sendCustomMessage(message, { triggerTurn: true });
      await session.waitForIdle();
      return receipt(structuredClone(message.details));
    },
  });
}
