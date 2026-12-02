// SubagentStop hook. Reads the event JSON on stdin and decides whether the sub-agent's report
// may go back to the parent session. To make the parent ask the sub-agent to try again it
// prints {"decision":"block","reason":"..."}, otherwise it prints nothing.
import { findSecrets } from './lib/secret-patterns.mjs';

export function judge(message) {
  const text = typeof message === 'string' ? message.trim() : '';
  if (text.length < 20) return 'The report is empty or too short. State what changed, what you ran, and the result.';
  const secrets = findSecrets(text);
  if (secrets.length) return 'The report contains something shaped like an API key. Remove it and report again.';
  if (/\b(tests?|typecheck)\b.*\b(skipped|not run|could not run)\b/i.test(text)) return 'Tests or typecheck were not run. Run them, or say exactly why they cannot run here.';
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let raw = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) raw += chunk;
  let event = {};
  try { event = JSON.parse(raw); } catch { /* no usable input, let it through */ process.exit(0); }
  const reason = judge(event.last_assistant_message);
  if (reason) process.stdout.write(JSON.stringify({ decision: 'block', reason }));
}
