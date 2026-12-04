import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { appendFileSync, existsSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { candidates, limits } from './matrix.mjs';

export const json = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
export const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
export const comparablePath = path => {
  const absolute = resolve(path).replaceAll('\\', '/');
  return process.platform === 'win32' ? absolute.toLowerCase() : absolute;
};

export function localEnvironment() {
  return Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('CODEX_') || key === 'CODEX_HOME'));
}

export class Codex {
  constructor(cwd, dir, disabled = [], prefix = '') {
    this.dir = dir;
    this.prefix = prefix;
    this.pending = new Map();
    this.events = [];
    this.id = 0;
    this.stderr = join(dir, `${prefix}codex.stderr.txt`);
    this.transcript = join(dir, `${prefix}transcript.jsonl`);
    const overrides = disabled.map(path => `{path=${JSON.stringify(path)},enabled=false}`).join(',');
    this.proc = spawn('codex', ['app-server', '-c', `skills.config=[${overrides}]`], {
      cwd, env: localEnvironment(), stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
    });
    writeFileSync(this.stderr, '');
    writeFileSync(this.transcript, '');
    this.proc.stderr.on('data', data => appendFileSync(this.stderr, data));
    this.proc.stdin.on('error', () => {});
    this.closed = new Promise(accept => this.proc.once('close', accept));
    this.proc.on('error', error => this.abort(error));
    this.proc.on('exit', (code, signal) => this.abort(new Error(`app-server exited (${code ?? signal})`)));
    createInterface({ input: this.proc.stdout }).on('line', line => {
      try { this.receive(JSON.parse(line)); }
      catch (error) { this.abort(error); }
    });
  }

  log(direction, message) {
    if (/^account\//.test(message.method || '')) return;
    appendFileSync(this.transcript, JSON.stringify({ at: new Date().toISOString(), direction, ...message }) + '\n');
  }

  send(message) {
    this.log('client', message);
    this.proc.stdin.write(JSON.stringify(message) + '\n');
  }

  receive(message) {
    this.log('server', message);
    if (!message.method && this.pending.has(message.id)) {
      const { accept, reject } = this.pending.get(message.id);
      this.pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else accept(message.result);
      return;
    }
    this.events.push(message);
    if (message.method && message.id !== undefined) this.handleRequest(message);
  }

  handleRequest({ method, id }) {
    if (/requestApproval$/.test(method)) {
      this.send({ id, result: { decision: 'decline' } });
      return;
    }
    if (method === 'item/tool/requestUserInput') {
      this.send({ id, result: { answers: {} } });
      return;
    }
    this.send({ id, error: { code: -32601, message: 'This eval client has no interactive tool or approval handler for this request.' } });
  }

  abort(error) {
    this.failure = error;
    for (const { reject } of this.pending.values()) reject(error);
    this.pending.clear();
  }

  call(method, params, ms = limits.startupMs) {
    if (this.failure) return Promise.reject(this.failure);
    const id = ++this.id;
    return new Promise((accept, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`${method} timed out`));
      }, ms);
      this.pending.set(id, {
        accept: value => { clearTimeout(timer); accept(value); },
        reject: error => { clearTimeout(timer); reject(error); },
      });
      this.send({ id, method, params });
    });
  }

  async start() {
    const result = await this.call('initialize', { clientInfo: { name: 'local-skill-evals', version: '1.0.0' }, capabilities: { experimentalApi: true } });
    this.send({ method: 'initialized', params: {} });
    return result;
  }

  async catalog(cwd, installed = {}) {
    const catalog = (await this.call('skills/list', { cwds: [cwd], forceReload: true })).data[0];
    if (!catalog || comparablePath(catalog.cwd) !== comparablePath(cwd)) throw Error('skills/list did not inventory the requested checkout');
    json(join(this.dir, `${this.prefix}skills.json`), catalog);
    const active = catalog.skills.filter(skill => candidates.includes(skill.name) && skill.enabled);
    if (active.length !== Object.keys(installed).length || active.some(skill => !installed[skill.name] || comparablePath(skill.path) !== comparablePath(installed[skill.name]))) {
      throw Error('Effective skill isolation failed. See skills.json.');
    }
    return catalog.skills.filter(s => s.enabled && !candidates.includes(s.name)).map(s => `${s.name}\t${s.path}`).sort();
  }

  async open(cwd) {
    const { thread, ...effective } = await this.call('thread/start', {
      cwd, model: limits.model, allowProviderModelFallback: false, sandbox: limits.sandbox,
      approvalPolicy: limits.approvalPolicy, approvalsReviewer: limits.approvalsReviewer,
      config: { model_reasoning_effort: limits.effort },
    });
    json(join(this.dir, `${this.prefix}thread.json`), { id: thread.id, path: thread.path, ...effective });
    if (effective.model !== limits.model || effective.approvalPolicy !== limits.approvalPolicy || effective.approvalsReviewer !== limits.approvalsReviewer ||
        effective.sandbox?.type !== 'workspaceWrite' || effective.sandbox?.networkAccess !== false) {
      throw Error('Effective model or permissions differ from frozen settings. See thread.json.');
    }
    this.thread = thread;
    return { model: effective.model, provider: effective.modelProvider, sandbox: effective.sandbox,
      approvalPolicy: effective.approvalPolicy, approvalsReviewer: effective.approvalsReviewer,
      effort: effective.reasoningEffort ?? limits.effort, serviceTier: effective.serviceTier };
  }

  async waitFor(predicate, ms, since = 0) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const match = this.events.slice(since).find(predicate);
      if (match) return match;
      if (this.failure) throw this.failure;
      await new Promise(accept => setTimeout(accept, 100));
    }
    throw Error(`Event wait timed out after ${ms} ms`);
  }

  async turn(prompt, label, skill, images = []) {
    const input = [{ type: 'text', text: prompt }, ...images.map(path=>({type:'localImage',path}))];
    if (skill) input.push({ type: 'skill', name: skill.name, path: skill.path });
    json(join(this.dir, `${this.prefix}${label}-prompt.json`), input);
    const start = Date.now();
    const since = this.events.length;
    const { turn } = await this.call('turn/start', { threadId: this.thread.id, effort: limits.effort, input });
    let completion;
    try {
      completion = await this.waitFor(event => event.method === 'turn/completed' && event.params.turn.id === turn.id,
        limits.turnMs - (Date.now() - start), since);
    } catch (error) {
      await this.call('turn/interrupt', { threadId: this.thread.id, turnId: turn.id }, 5000).catch(() => {});
      throw error;
    }
    const events = this.events.slice(since);
    const items = events.filter(event => event.method === 'item/completed').map(event => event.params.item);
    const replies = items.filter(item => item.type === 'agentMessage');
    const reply = replies.findLast(item => item.phase === 'final_answer')?.text ?? replies.at(-1)?.text;
    const usage = events.findLast(event => event.method === 'thread/tokenUsage/updated' && event.params.turnId === turn.id)?.params.tokenUsage.total ?? null;
    if (reply) writeFileSync(join(this.dir, `${this.prefix}${label}-reply.md`), reply + '\n');
    const result = { id: turn.id, status: completion.params.turn.status, error: completion.params.turn.error,
      seconds: (Date.now() - start) / 1000, usage, reply, items };
    json(join(this.dir, `${this.prefix}${label}-turn.json`), result);
    if (result.status !== 'completed' || !reply?.trim()) throw Error(`Turn incomplete: ${result.error?.message ?? result.status}`);
    return result;
  }

  async close() {
    this.proc.stdin.end();
    const timer = setTimeout(() => this.proc.kill(), 4000);
    let grace;
    await Promise.race([this.closed, new Promise(accept => { grace = setTimeout(accept, 7000); })]);
    clearTimeout(grace);
    this.proc.stdout.destroy();
    this.proc.stderr.destroy();
    this.proc.stdin.destroy();
    this.proc.unref();
    clearTimeout(timer);
    const rollout = this.thread?.path;
    if (rollout && existsSync(rollout) && statSync(rollout).size) {
      const contents = readFileSync(rollout, 'utf8');
      writeFileSync(join(this.dir, `${this.prefix}rollout.jsonl`), contents);
      return contents.split('\n').filter(line => line.trim()).map(line => JSON.parse(line));
    }
    return [];
  }
}

const normalizeText = value => value?.toLowerCase().replaceAll('\\', '/');
export function skillProof(rollout, turns, paths) {
  const injected = rollout.flatMap((row, i) => {
    if (row.type !== 'response_item' || row.payload?.type !== 'message' || row.payload.role !== 'user') return [];
    return (row.payload.content ?? []).filter(part => part.type === 'input_text').map(part => ({ line: i + 1, text: part.text }));
  });
  return paths.flatMap(({ name, path }) => {
    const source = normalizeText(path);
    const added = injected.find(entry => /<skill[>\s]/i.test(entry.text) && normalizeText(entry.text)?.includes(source));
    if (added) return [{ name, path, method: 'runtime skill injection', rolloutLine: added.line }];
    const loaded = turns.flatMap(turn => turn.items).find(item => item.type === 'commandExecution' && item.status === 'completed' &&
      item.exitCode === 0 && normalizeText(item.command)?.includes(source) &&
      item.aggregatedOutput?.includes(`name: ${name}`));
    return loaded ? [{ name, path, method: 'successful exact path read', itemId: loaded.id }] : [];
  });
}
