import { basename } from 'node:path';

// An export may contain response_item messages, event_msg mirrors, or both.
export function codexSession(file, records, classify, skills) {
  const ev = [];
  let model = null, cwd = null, session = basename(file, '.jsonl');
  let turn = null, lastInput = null;
  for (const { type, payload = {}, timestamp } of records) {
    if (type === 'session_meta') {
      cwd = payload.cwd ?? cwd;
      session = payload.id ?? payload.session_id ?? session;
    }
    if (type === 'turn_context' || (type === 'event_msg' && ['task_started', 'turn_started'].includes(payload.type))) {
      if (payload.turn_id && turn !== payload.turn_id) {
        turn = payload.turn_id;
        lastInput = null;
      }
      if (payload.model) {
        model = payload.model;
        if (lastInput?.event && !lastInput.event.model) lastInput.event.model = model;
      }
    }
    const streamMessage = type === 'event_msg' && payload.type === 'user_message';
    const rolloutMessage = type === 'response_item' && payload.type === 'message' && payload.role === 'user';
    const completedMessage = type === 'event_msg' && payload.type === 'item_completed' && payload.item?.type === 'UserMessage';
    if (!streamMessage && !rolloutMessage && !completedMessage) continue;
    if (completedMessage && payload.turn_id && turn !== payload.turn_id) {
      turn = payload.turn_id;
      lastInput = null;
    }
    const origin = streamMessage ? 'stream' : rolloutMessage ? 'rollout' : 'completed';
    const parts = completedMessage ? payload.item.content : payload.content;
    const content = streamMessage ? [payload.message] : (parts ?? [])
      .filter(part => part.type === 'input_text' || part.type === 'text').map(part => part.text);
    const prompt = [], loaded = [];
    for (const part of content) {
      if (typeof part !== 'string') continue;
      const text = part.trim();
      if (/^(?:<environment_context>|# AGENTS\.md instructions\b|<user_instructions>|<user_preferences>)/i.test(text)) continue;
      const injected = text.match(/^<skill>\s*<name>([\w:-]+)<\/name>\s*<path>[^<]+[\\/]SKILL\.md<\/path>/i);
      if (rolloutMessage && injected) {
        const name = injected[1].split(':').at(-1);
        if (skills.includes(name)) loaded.push(name);
      } else if (text) prompt.push(text);
    }
    const text = prompt.join('\n');
    if (text && !(lastInput?.text === text && lastInput.origin !== origin)) {
      const event = classify(text);
      lastInput = { text, origin, event };
      if (event?.kind === 'use') event.requested = [...event.skills];
      if (event) ev.push(Object.assign(event, { t: timestamp, model }));
    }
    if (loaded.length && lastInput?.event && lastInput.event.kind !== 'rate') {
      const event = lastInput.event;
      event.skills = [...new Set([...(event.skills ?? []), ...loaded])];
      event.loaded = [...new Set([...(event.loaded ?? []), ...loaded])];
      event.kind = 'use';
    }
  }
  return { tool: 'codex', session, cwd, ev };
}
