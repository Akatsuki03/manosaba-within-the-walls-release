// Closed grammar for an audible self-echo followed by a separate comment
// and a present, explicitly named stationary orientation.
const audibleEchoFrame = /^我\s*(?:轻声|輕聲|低声|低聲|小声|小聲|出声|開口|开口|轻轻地?|輕輕地?)?\s*(?:重复|重複|复述|複述|覆述|念|说|說)(?:了)?(?:一遍|一次|一声|一聲)[，,；;。]\s*$/u;
const endingOrientation = /^我\s*(?:随后|隨後|然后|然後|接着|接著)?\s*(?:看向|望向|转向|轉向|面向|朝向|转头看向|轉頭看向)\s*([\p{L}·・]{1,24})(?:[，,]\s*(?:我\s*)?(?:稍稍|轻轻|輕輕|微微|略微|轻|輕)?[点點](?:了?[点點]|了)?[头頭])?[。！!]?$/u;

export function heardEchoParts(raw, quotes) {
  if (typeof raw!=='string' || raw.length>1000 || quotes?.length!==2 || raw.slice(0,quotes[0].open).trim()
    || !audibleEchoFrame.test(raw.slice(quotes[0].close,quotes[1].open).trim())) return null;
  const at=raw.slice(quotes[1].close).search(/\S/u);
  if (at<0) return null;
  const start=quotes[1].close+at, action=raw.slice(start).trimEnd();
  const ref=endingOrientation.exec(action)?.[1];
  const excerpt=raw.slice(quotes[0].start,quotes[0].end).replace(/^[\s\p{P}]+|[\s\p{P}]+$/gu,'');
  return ref && /^[\p{L}\p{N}]{4,60}$/u.test(excerpt) ? {quotes, action, start, ref, excerpt} : null;
}

export function echoMatchesSpeech(excerpt, speech) {
  if (typeof speech!=='string' || !/^[\p{L}\p{N}]{4,60}$/u.test(excerpt)) return false;
  if (speech.includes(excerpt)) return true;
  // The original simile and its contiguous noun phrase are required; only
  // one spelled-out generic classifier may be elided. No paraphrase matching.
  const noun=excerpt.startsWith('像') ? excerpt.slice(1) : '';
  return noun.length>=4 && new RegExp('像一(?:团|團|块|塊|层|層|片|抹|滩|灘|笔|筆|个|個|朵|阵|陣)'+noun
    +'(?=(?:[吧呢啊呀]|一样|一樣|似的)?(?:[\\s\\p{P}]|$))','u').test(speech);
}

// Like other observed-utterance contracts, accept only the last completed
// action's latest actually delivered voice, paired with its hearing journal
// and accepted speak decision. Never infer hearing from line text or roster.
export function freshHeardStatement(state,player,audible) {
  if (audible.length<3 || !audible.includes(player) || !Number.isSafeInteger(state.worldTime)) return null;
  const previous=state.agentActions?.at(-1), now=state.worldTime;
  if (!previous?.beats?.length) return null;
  const row=state.entries.findLast(item=>['speech','writing'].includes(item.delivery) && item.audienceIds?.includes(player));
  if (!row || row.delivery!=='speech' || row.communication?.kind!=='statement' || row.speakerId===player
    || !audible.includes(row.speakerId) || !row.audienceIds.includes(row.speakerId)
    || !row.audienceIds.some(id=>id!==player && id!==row.speakerId && audible.includes(id))
    || !Number.isSafeInteger(row.occurredAt) || row.occurredAt>now || now-row.occurredAt>180
    || !Number.isSafeInteger(row.learnedAt) || row.learnedAt<row.occurredAt || row.learnedAt>now
    || (row.textByActor?.[player] ?? row.text)!==row.text) return null;
  const observation=state.caseRuntime?.observations?.find(item=>item.id===row.observationKey);
  if (!observation || observation.delivery!=='speech' || observation.speakerId!==row.speakerId || observation.text!==row.text
    || observation.occurredAt!==row.occurredAt || !observation.audienceIds?.includes(player)) return null;
  const decisions=state.agentAutonomy?.decisions;
  const auditedRevision=decisions?.findLast(item=>Number.isSafeInteger(item.sceneBeat) && Number.isSafeInteger(item.sceneRevision))?.sceneRevision;
  // Nested regeneration forks change the envelope revision but retain this
  // same final NPC stage batch. Accept only its exact audit revision, still
  // paired below with the latest sealed job and the exact acquired event.
  const from=state.restoredFrom;
  const forkBatch=Number.isSafeInteger(from?.generation) && from.generation<state.generation
    && Number.isSafeInteger(from.revision) && from.revision<state.revision && auditedRevision<=from.revision;
  const accepted=previous.beats.some(beat=>row.observationKey===`npc:${previous.jobId}:beat:${beat.beat}:${row.speakerId}`
    && beat.decisions.some(({actorId,proposal})=>actorId===row.speakerId && proposal?.decision?.operation?.type==='speak'
      && proposal.communication?.kind==='statement' && proposal.utterance===row.text)
    && decisions?.some(item=>item.actorId===row.speakerId && item.accepted===true && item.operation?.type==='speak'
      && item.sceneBeat===beat.beat && (item.sceneRevision===state.revision || forkBatch && item.sceneRevision===auditedRevision)
      && item.at===row.occurredAt));
  return accepted ? row : null;
}
