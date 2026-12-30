// Opt-in synthetic fixtures only. No model fallback or automatic retry.
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
export const model = 'deepseek-v4-flash';
let queue = Promise.resolve();
export function infer(messages, tools) {
  const request = queue.then(async () => {
    const key = process.env.DEEPSEEK_API_KEY;
    if (!key) throw Error('Live acceptance requires DEEPSEEK_API_KEY');
    await delay(2100);
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(60000),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, messages, tools, stream: false, thinking: { type: 'enabled' }, reasoning_effort: 'low' }),
    });
    if (!response.ok) throw Error(`DeepSeek HTTP ${response.status}, Retry-After ${response.headers.get('retry-after') ?? 'unspecified'}`);
    const result = await response.json();
    const message = result.choices?.[0]?.message;
    if (!message || !result.model?.startsWith(model)) throw Error('Unexpected DeepSeek response or model');
    return message;
  });
  queue = request;
  return request;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let prompt = '';
  for await (const chunk of process.stdin) prompt += chunk;
  const message = await infer([{ role: 'user', content: prompt }]);
  process.stdout.write(message.content.trim());
}
