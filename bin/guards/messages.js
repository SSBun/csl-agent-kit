"use strict";

const r = require("./runtime.js");

function publicArguments(value) {
  try {
    return r.clean(JSON.stringify(value, (key, item) => /^(inputId|token|password|authorization|apiKey)$/i.test(key) ? "[redacted]" : item), 500);
  } catch { return "Arguments unavailable"; }
}

function publicHistory(messages) {
  const history = [];
  let bytes = 0;
  for (const message of messages.filter(item => ["user", "assistant", "toolResult"].includes(item.role)).slice(-20).reverse()) {
    const content = Array.isArray(message.content) ? message.content : [];
    const item = {
      role: message.role,
      at: message.timestamp,
      text: r.clean(typeof message.content === "string" ? message.content : content.filter(block => block.type === "text").map(block => block.text).join("\n"), 1000),
    };
    const calls = content.filter(block => block.type === "toolCall").slice(0, 4);
    if (calls.length) item.calls = calls.map(call => ({ name: r.clean(call.name, 200), id: r.clean(call.id, 200), arguments: publicArguments(call.arguments) }));
    if (message.role === "toolResult") Object.assign(item, { toolName: r.clean(message.toolName, 200), toolCallId: r.clean(message.toolCallId, 200), isError: message.isError === true });
    const size = Buffer.byteLength(JSON.stringify(item));
    if (bytes + size > 24000) break;
    bytes += size;
    history.unshift(item);
  }
  return history;
}

module.exports = { publicArguments, publicHistory };
