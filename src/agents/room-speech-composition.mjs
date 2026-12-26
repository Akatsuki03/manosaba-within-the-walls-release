import { isDeepStrictEqual } from 'node:util';
import { localOpenSpeechSequenceFocus, localRoomSpeechScene, roomGroupSpeechSource, topLevelPlayerQuotes } from './player-address-resolution.mjs';

// The group qualifier is about current perceptible people, never a route or
// invisible room. Explicit subgroup selectors such as “那两个人” are separate.
const roomFrame = /^(?:我\s*)?(?:对|對|向|朝)(?:着|著)?\s*(?:(?:附近|身边|身邊|眼前|面前|在场|在場|这里|這裡|同室|周围|周圍)(?:的)?(?:人们|人們|人|几个人|幾個人|几位|幾位|大家|众人|眾人|各位)|大家|众人|眾人|各位|你们|你們)\s*(?:说(?:道)?|說(?:道)?|问(?:道)?|問(?:道)?|开口(?:说|问)|開口(?:說|問)|询问|詢問)\s*[：:]\s*$/u;
const direction = '(?:那(?:个|個|一)?人|那位(?:人|同伴)?|有人|对方|對方|他|她)(?:刚才|剛才|方才)?(?:走去|走过去|走過去|走开|走開|离开|離開|离去|離去|去往)(?:的)?方向';
const departingGaze = new RegExp(`^我(?:先|又|再|转头|轉頭|回头|回頭)?\\s*(?:(?:朝|向|往)(?:刚才|剛才|方才)?${direction}(?:看|望|瞧)(?:了)?(?:一眼|一下)|(?:看|望|瞧)(?:了)?(?:一眼|一下)(?:刚才|剛才|方才)?${direction})[，,。；;！!]$`, 'u');
const routeFrame = new RegExp(`^沿(?:着|著)?(?:刚才|剛才|方才)?(?:${direction}|(?:眼前|当前|當前|现在|現在)(?:的)?通路)\\s*[，,]\\s*`, 'u');
const moveFrame = /^(?:我\s*)?(?:(?:先|就|便|接着|接著|然后|然後|随后|隨後|再)\s*)?(?:朝|往|向)?\s*(?:走向|前往|径直走向|徑直走向|走到|来到|來到|走进|走進|去|返回|回到)\s*([^\s，,、；;：:。！？!?]{1,36})(?:[。！!])?$/u;
const reverseMoveFrame = /^(?:朝|往|向)\s*([^\s，,、；;：:。！？!?]{1,36})\s*(?:走去|走过去|走過去|迈步|邁步|走)[。！!]?$/u;
const moveLead = /^(?:(?:然后|然後|随后|隨後|接着|接著|再|接下来|接下來)[，,]?\s*)?(?:我\s*)?(?:(?:先|就|便|接着|接著|然后|然後|随后|隨後|再)\s*)?/u;
const forbiddenDestination = /(?:跟随|跟隨|跟着|跟著|过去|過去|那边|那邊|方向|绕|繞|之后|之後|一下|看看|再去|然后|然後|或者|还是|還是|和|、|(?:里|裡|内|內)的)/u;
const singularAddress = /^(?:(?:请|請|麻烦|麻煩|拜托|拜託)\s*)?(?:(?:你|您)(?!们|們)|(?:这|這|那)位|(?:戴|穿).{1,15}(?:的你|那位)|[^，,。！？!?]{1,12}(?:同学|同學|小姐|先生|酱|醬|桑))(?=$|[，,：:。！？!?\s]|(?:听|聽|来|來|说|說|能|知|请|請))/u;
const sourceText = value => typeof value === 'string' && value.length <= 1400 && !/[<>\u0000-\u0009\u000b-\u001f\u007f\p{Cf}]/u.test(value);
const comparable = value => typeof value === 'string' ? value.normalize('NFKC').trim() : '';

export function roomSpeechCompositionRoot(raw, scene) {
  if (!sourceText(raw) || scene !== undefined && !localRoomSpeechScene(scene)) return null;
  const quotes = topLevelPlayerQuotes(raw), quote = quotes?.[0];
  if (quotes?.length !== 1 || !/^[。！!.\s]*$/u.test(raw.slice(quote.close))) return null;
  const frame = raw.slice(0, quote.open).trim(), text = raw.slice(quote.start, quote.end);
  if (!text.trim() || /[「」『』“”"\n]/u.test(text) || text.split(/[。！？!?；;，,：:]/u).some(piece => singularAddress.test(piece.trim()))) return null;
  // Keep existing exact root-name exclusions without altering the older
  // room grammar: the actual explicit local audience frame was checked below.
  if (!roomGroupSpeechSource(`对众人说：${raw.slice(quote.open, quote.close)}`, scene)) return null;
  let gaze = '';
  if (!roomFrame.test(frame)) {
    const bridge = /^(.*?[，,。；;！!])\s*(.+)$/u.exec(frame);
    if (!bridge || !roomFrame.test(bridge[2])) return null;
    gaze = bridge[1];
  }
  const deicticLook = gaze && departingGaze.test(gaze);
  if (gaze && !deicticLook && !(scene ? localOpenSpeechSequenceFocus(gaze, scene)
    : /^我(?:先|又|再|稍|轻|輕|转|轉|回|朝|向|望|看|瞧|环|環|点|點|停|顿|頓)/u.test(gaze))) return null;
  // “where that person went” indicates the player's orientation, not a new
  // NPC event or evidence of a destination. Do not republish the presupposed
  // departure. The original source frame remains intact on the action record.
  const action = deicticLook ? `我朝那个方向${/[望瞧]/u.test(gaze) ? '望' : '看'}了一眼。`
    : gaze ? gaze.replace(/[,，；;]$/u, '。') : '我向附近的人开口。';
  return { start: quote.start, end: quote.end, text, ...(gaze ? { gaze } : {}), action, form: 'current-room-group@1' };
}

export function roomSpeechCompositionMove(raw, scene) {
  if (!sourceText(raw) || !raw.trim() || /[「」『』“”"\n]/u.test(raw.trim())) return null;
  const text = raw.trim().replace(moveLead, '').replace(routeFrame, '');
  const reference = (moveFrame.exec(text) || reverseMoveFrame.exec(text))?.[1]?.trim();
  if (!reference || forbiddenDestination.test(reference)) return null;
  if (scene === undefined) return { reference };
  if (typeof scene.roomId !== 'string' || !Array.isArray(scene.adjacent)) return null;
  const matches = scene.adjacent.filter(row => typeof row.id === 'string' && row.id !== scene.roomId
    && [row.id, row.label].some(label => comparable(label) === comparable(reference)));
  return matches.length === 1 ? { reference, destination: matches[0].id } : null;
}

// Version 2 owns just one marked edge; the later destination remains raw
// input, not an attempted action or a scheduled continuation.
const immediateRise = /^我\s*(?:(?:立刻|马上|馬上|随即|隨即|先|便|就)\s*)?(?:起身|站起身|站起来|站起來)[，,]\s*/u;
const firstEdgeFrame = /^我\s*(?:(?:先|接着|接著|随后|隨後|然后|然後)\s*)?(?:走出|离开|離開)\s*([\p{L}\p{N}]{1,20})[，,。；;]\s*(?:沿(?:着|著)?|经(?:过)?|經(?:過)?|穿过|穿過|经过)\s*([\p{L}\p{N}]{1,20}?)(?:[，,]\s*)?((?:返回|回到|回去|前往|走向|去)\s*(?:自己(?:的)?|我的|所属的|所屬的)?[\p{L}\p{N}]{2,24})[。！!]?$/u;
function emptyRoomEdgeSpeech(raw,scene) {
  const quotes=topLevelPlayerQuotes(raw), quote=quotes?.[0];
  if (quotes?.length!==1) return null;
  const end=quote.close+(/^[。！!.]/u.test(raw.slice(quote.close)) ? 1 : 0);
  const head=raw.slice(0,end), route=raw.slice(end).trim(), bridge=firstEdgeFrame.exec(route);
  const ownSpeech=roomSpeechCompositionRoot(head.replace(immediateRise,''));
  if (!ownSpeech || ownSpeech.gaze || !bridge) return null;
  const speech={start:quote.start,end:quote.end,text:ownSpeech.text};
  const [,from,via,deferred]=bridge;
  if (forbiddenDestination.test(from) || forbiddenDestination.test(via)
    || /(?:再|随后|隨後|之后|之後|然后|然後|或者|如果|若|可能|等到|尝试|嘗試|并|並|强行|強行|闯|闖|开门|開門|锁|鎖|看看|搜|找|拿|取|帮|幫)/u.test(deferred)) return null;
  if (scene===undefined) return {version:2,raw,speech,from,via,deferred};
  if (!Array.isArray(scene.nearby) || scene.nearby.length!==0 || !Array.isArray(scene.adjacent)
    || !Array.isArray(scene.permittedDestinations) || !['daily',undefined].includes(scene.case?.stage) || scene.guard?.pending
    || comparable(from)!==comparable(scene.location)) return null;
  const matches=scene.adjacent.filter(row=>row.id!==scene.roomId && comparable(row.label)===comparable(via));
  return matches.length===1 && scene.permittedDestinations.includes(matches[0].id)
    ? {version:2,raw,speech,from,via,deferred,movement:{destination:matches[0].id}} : null;
}
export function roomSpeechCompositionSource(raw, scene, version=1) {
  if (!sourceText(raw)) return null;
  if (version===2) return emptyRoomEdgeSpeech(raw,scene);
  if (version!==1) return null;
  const quotes = topLevelPlayerQuotes(raw), quote = quotes?.[0];
  if (quotes?.length !== 1) return null;
  const end = quote.close + (/^[。！!.]/u.test(raw.slice(quote.close)) ? 1 : 0);
  const head = raw.slice(0, end), tail = raw.slice(end).trim();
  const speech = roomSpeechCompositionRoot(head, scene), movement = roomSpeechCompositionMove(tail, scene);
  return speech && movement ? { head, tail, speech, movement } : null;
}

export function roomSpeechCompositionPlan(proof) {
  if (!proof?.movement?.destination) return null;
  if (proof.version===2) {
    const summary='原话仅本人听见；只尝试已明确的第一条相邻通路。';
    return {type:'plan',route:'steps',summary,activitySelection:{kind:'ordinary'},steps:[
      {text:proof.raw,condition:'always',intent:{type:'move',destination:proof.movement.destination,summary}},
    ]};
  }
  const summary = '先向当前附近的人说出原话，再由本人尝试经过一条已知相邻通路。';
  return { type: 'plan', route: 'steps', summary, activitySelection: { kind: 'ordinary' }, steps: [
    { text: proof.head, condition: 'always', intent: { type: 'conversation', speechScope: 'room', summary: '向当前同室的人说出原话。', playerText: proof.speech.text } },
    { text: proof.tail, condition: 'previous_completed', intent: { type: 'move', destination: proof.movement.destination, summary: '尝试前往明确选择的相邻地点。' } },
  ] };
}

export function roomSpeechCompositionPerformance(data, slot) {
  if (![1,2].includes(data.roomSpeechCompositionVersion) || data.ordinaryAddressVersion !== 3 || data.communication !== 'speech'
    || data.ordinaryDialogueSequenceVersion !== undefined || data.statementReaction !== undefined) return null;
  const { intent, rawInput, scene } = data;
  if (data.roomSpeechCompositionVersion===2) {
    const proof=roomSpeechCompositionSource(rawInput,scene,2);
    return proof && intent?.type==='move' && intent.destination===proof.movement.destination && (slot===undefined || slot==='performance')
      && data.roomGroupSpeechVersion===undefined && data.communicationSelection===null
      ? {action:'我试着沿当前通路前往。',utterance:proof.speech.text} : null;
  }
  if (intent?.type === 'conversation' && (slot === undefined || slot === 'performance') && data.roomGroupSpeechVersion === 1
    && intent.speechScope === 'room' && intent.targetId === undefined) {
    const root = roomSpeechCompositionRoot(rawInput, scene);
    if (root && root.text === intent.playerText && data.communicationSelection?.text === root.text) return { action: root.action, utterance: root.text };
  }
  if (intent?.type === 'move' && (slot === undefined || slot === 'performance:1') && data.roomGroupSpeechVersion === undefined
    && intent.targetId === undefined && intent.speechScope === undefined && data.communicationSelection === null) {
    const move = roomSpeechCompositionMove(rawInput, scene);
    if (move?.destination === intent.destination) return { action: '我试着沿当前通路前往。' };
  }
  return null;
}

export function exactRoomSpeechCompositionPlan(candidate, proof) {
  const expected = roomSpeechCompositionPlan(proof);
  if (!expected || !candidate) return false;
  // The downstream causal/root carrier projects away service-only selection.
  const { activitySelection, ...root } = expected;
  return isDeepStrictEqual(candidate, activitySelection && Object.hasOwn(candidate, 'activitySelection') ? expected : root);
}
