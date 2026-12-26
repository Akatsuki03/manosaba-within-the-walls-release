import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

// The public option is a handle, not authority. Only this host-side projection
// knows the actual room / item / recipient. Rebuild it before admitting a turn.
const runtimeKinds = new Set(['take', 'drop', 'give', 'return', 'accept-item', 'decline-item', 'inspect-object']);
const reject = () => { throw Object.assign(new Error('请重新确认当前行动和发言。'), { code: 'INVALID_PLAYER_INPUT' }); };
const record = (value, keys) => value && Object.getPrototypeOf(value) === Object.prototype
  && Object.keys(value).every(key => keys.includes(key));

export function controlOptions(scene) {
  const options = [];
  function offer(kind, label, intent, action) {
    const optionId = createHash('sha256').update(JSON.stringify([2, kind, scene.roomId, intent])).digest('hex').slice(0, 32);
    options.push({ optionId, kind, label, intent, action });
  }
  offer('look', '观察四周', { type: 'look', summary: '观察眼前的环境。' }, '我环顾四周。');
  offer('wait', '等待片刻', { type: 'wait', summary: '在原地短暂等待。' }, '我在原地等了一会儿。');
  if (scene.screenAvailable) offer('broadcast', '查看屏幕',
    { type: 'broadcast', summary: '查看眼前的显示屏。' }, '我看向眼前的屏幕。');
  if (scene.case?.kind === 'causal' && (scene.case.stage !== 'investigation' || scene.case.remainingSeconds >= 120)) {
    for (const { id, name } of scene.case.inspectables || []) {
      offer('inspect', `检查${name}`, { type: 'case', operation: 'inspect', subjectId: id, summary: `检查${name}。` },
        `我仔细查看${name}。`);
    }
  }
  for (const { id, label } of scene.adjacent || []) {
    if (!scene.permittedDestinations?.includes(id)) continue;
    offer('move', `前往${label}`, { type: 'move', destination: id, summary: `尝试前往${label}。` }, `我试着往${label}走去。`);
  }
  for (const { id, label, kind } of scene.caseRuntime?.options || []) {
    if (!runtimeKinds.has(kind) || !id || !label) continue;
    offer(kind, `执行${label}`, { type: 'runtime', subjectId: id, summary: `尝试${label}。` }, `我试着${label}。`);
  }
  // The player must be able to distinguish two recipients without seeing private IDs.
  const counts = new Map();
  for (const { label } of options) counts.set(label, (counts.get(label) || 0) + 1);
  return options.filter(({ label }) => counts.get(label) === 1);
}

export function publicControls(offers, canSpeak) {
  return { version: 2, canSpeak, options: offers.map(({ optionId, kind, label }) => ({ optionId, kind, label })) };
}

// No free-form text, private target, client-supplied intent or outcome in this envelope.
export function readControl(input) {
  if (!record(input, ['version', 'requestId', 'expectedGeneration', 'expectedRevision', 'action', 'expression', 'order', 'recoverScene', 'newAttemptOf'])
    || input.version !== 2 || (!input.action && !input.expression)) reject();
  const request = { version: 2 };
  if (Object.hasOwn(input, 'action')) {
    if (!record(input.action, ['optionId']) || typeof input.action.optionId !== 'string' || !/^[0-9a-f]{32}$/u.test(input.action.optionId)) reject();
    request.action = { optionId: input.action.optionId };
  }
  if (Object.hasOwn(input, 'expression')) {
    const line = input.expression;
    if (!record(line, ['type', 'text']) || line.type !== 'speech' || typeof line.text !== 'string'
      || !line.text.trim() || line.text.length > 1400 || /[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(line.text)) reject();
    request.expression = { type: 'speech', text: line.text };
  }
  if (request.action && request.expression) {
    if (!['before', 'after'].includes(input.order)) reject();
    request.order = input.order;
  } else if (Object.hasOwn(input, 'order')) reject();
  return request;
}

export function bindControl(request, offers, canSpeak) {
  const parts = [];
  if (request.action) {
    const matches = offers.filter(row => row.optionId === request.action.optionId);
    if (matches.length !== 1) reject();
    const { label, intent, action } = matches[0];
    parts.push({ text: label, intent: structuredClone(intent), performance: { action } });
  }
  if (request.expression) {
    if (!canSpeak) reject();
    const utterance = request.expression.text;
    const speech = { text: `我公开说：「${utterance}」`, intent: { type: 'act', summary: '向现场说出原话。' },
      performance: { action: '我开口说道。', utterance } };
    if (request.order === 'after') parts.push(speech); else parts.unshift(speech);
  }
  const text = parts.map(part => part.text).join('；');
  if (!parts.length || text.length > 2000) reject();
  return { request, text, parts };
}

export function controlResult(control, slot) {
  if (!control) return undefined;
  if (slot === 'intent') return { type: 'plan', route: 'steps', summary: '按玩家确认的顺序尝试当前行动。',
    activitySelection: { kind: 'ordinary' }, steps: control.parts.map(({ text, intent }, i) => ({
      text, intent, condition: i === 0 ? 'always' : 'previous_completed',
    })) };
  if (slot === 'performance') return control.parts[0].performance;
  if (slot === 'performance:1') return control.parts[1]?.performance;
}

export function assertControlBinding(control, raw, offers, canSpeak) {
  if (control.text !== raw || !isDeepStrictEqual(control, bindControl(readControl(control.request), offers, canSpeak))) reject();
}
