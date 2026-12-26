import { ADMISSION_RUNTIME_REVISION } from './ordinary-admission32.mjs';
import { EVENT_DIRECTOR_RUNTIME_REVISION } from '../director/director-event-runtime.mjs';
import { adjudicationPolicy, validateRunBoundary } from '../content/effective-run-boundary.mjs';
import { PUBLICATION_RUNTIME_REVISION } from '../scenes/ordinary-publication31.mjs';
import { CAPACITY_RUNTIME_REVISION } from '../content/ordinary-capacity30.mjs';
import { KNOWN_TARGET_RUNTIME_REVISION } from '../content/relationship-context-policy.mjs';
import { deferredOpenActionOffset, supportsOpenActionDeferral, supportsOpenPlayerAction } from './open-player-action.mjs';
import { projectLocalSpeechCandidate, projectObservedOrientationCandidate, projectOrdinaryRoomShiftCandidate, validateCommunicationPlan, proveReadinessHostIntent, readinessApproachPlan, openOrientationHostPlan, waitRoomQuestionHostPlan, standaloneWaitHostPlan, localGroupContinuationPlan } from './communication-selection30.mjs';
import { localConditionalWaitSource, localConditionalWaitPlan } from './player-address-resolution.mjs';
import { localTravelAttemptSource, localTravelAttemptPlan } from './player-address-resolution.mjs';
import { roomSpeechCompositionPlan, roomSpeechCompositionSource } from './room-speech-composition.mjs';
import { localSearchConversationDomain, localAmbientSpeechDomain, ordinaryLocalAmbientSpeechSource, localApproachDomain, ordinaryLocalApproachSource, observedOrientationSequenceDomain, localPointReplySequenceDomain, ordinaryDialogueSequence, ordinaryLocalSpeechSource, ordinaryRoomShiftSource, isLocalComposedDialogueSequence, ORDINARY_DIALOGUE_SEQUENCE_VERSIONS } from './player-address-resolution.mjs';
import { TRUSTED_COMMUNICATION_RUNTIME_REVISION } from '../content/relationship-context-policy.mjs';
import {SOURCE_ACQUISITION_RUNTIME_REVISION} from '../content/relationship-context-policy.mjs';
import {SCREEN_BROADCAST_RUNTIME_REVISION} from '../content/relationship-context-policy.mjs';
import { SOFT_PURPOSE, SOFT_SLOT, captureCooperativeRephrase, validateCooperativeRephraseCandidate, softBoundaryDiagnostic } from './cooperative-rephrase.mjs';
import { mergeHostSceneEvents, hostSceneDocument } from '../scenes/scene-document.mjs';
import { INTENT_RUNTIME_REVISION, CASE_BOUNDARY_RUNTIME_REVISION, SOFT_RUNTIME_REVISION, EXPLICIT_INTENT_RUNTIME_REVISION, ORDINARY_PLAN_RUNTIME_REVISION, SEMANTIC_ORDINARY_RUNTIME_REVISION, SEMANTIC_ADMISSION_RUNTIME_REVISION, INTENT_OBJECT_RUNTIME_REVISION, EXPLICIT_STANDARD_RUNTIME_REVISION, PLAN_CARDINALITY_RUNTIME_REVISION, UNIQUE_RECIPIENT_RUNTIME_REVISION, ATOMIC_SOURCE_RUNTIME_REVISION, LOSSLESS_PLAN_RUNTIME_REVISION, ATOMIC_PLAN_RUNTIME_REVISION, SOFT_REFERENCE_RUNTIME_REVISION, hasSoftRuntime, hasIntentRuntime, hasSemanticOrdinaryRuntime, hasIntentAdmissionRuntime } from '../content/relationship-context-policy.mjs';
import { validateIntentPlan, intentPlanDiagnostic, INTENT_PLAN_FAILURE_RULES } from './player-intent-contract.mjs';
import { isAuthoredMagicContext } from './authored-magic-intent.mjs';
import { INTENT_ADMISSION_PURPOSE, validateIntentAdmission, intentAdmissionDiagnostic, INTENT_ADMISSION_FAILURE_RULES } from './intent-admission-contract.mjs';
import { isDeepStrictEqual } from 'node:util';
import { relationshipPacketPolicy } from '../content/content-revisions.mjs';
import { RELATIONSHIP_CONTEXT_BUDGETS, relationshipContextPin } from '../content/relationship-context-policy.mjs';
import { isProxy } from 'node:util/types';
import { buildNarrativeContext, validateNarrativeOutput } from './narrative-boundaries.mjs';
import { validateSystemSeal } from '../cognition/dialogue-context-policy.mjs';
import { assertInitialRunPolicy, requiresInitialBoundaryReview, validateInitialBoundaryAssessments, initialBoundaryAssessmentDiagnostic, INITIAL_BOUNDARY_FAILURE_RULES } from '../content/initial-run-policy.mjs';

export const INITIAL_BOUNDARY_REVIEW_SLOT = 'initial-boundary-review';
export const WORLD_SERVICE_PRINCIPAL = 'host:world_adjudicator';
const principal = Object.freeze({ kind: 'service', id: 'world_adjudicator' });
export const SETUP_ASSISTANT_CONTRACT = Object.freeze({ principalId: 'host:setup_assistant', available: false,
  slot: 'relationships', sourceKind: 'creation-draft', codec: 'setup-relationships-candidate@1',
  maxInputBytes: 65536, maxOutputBytes: 49152, maxTokens: 4096, timeoutMs: 60000 });
export const SERVICE_INTENT_FAILURE_RULES = Object.freeze([...INTENT_ADMISSION_FAILURE_RULES, ...INTENT_PLAN_FAILURE_RULES, ...INITIAL_BOUNDARY_FAILURE_RULES, 'intent-service-scope', 'intent-service-output-cap']);
const SERVICE_OUTPUT_DIAGNOSTICS = new WeakMap();
export const serviceTaskOutputDiagnostic = error => SERVICE_OUTPUT_DIAGNOSTICS.get(error) ?? null;
const fail = (code = 'INVALID_AGENT_JOB', diagnostic) => {
  const error = Object.assign(new Error(code === 'SERVICE_UNAVAILABLE' ? '此宿主服务尚未开放。' : '宿主服务任务不符合固定主体、来源或输出契约。'), { code });
  if (diagnostic) SERVICE_OUTPUT_DIAGNOSTICS.set(error, diagnostic);
  throw error;
};
function record(value, fields, required = fields) {
  if (!value || typeof value !== 'object' || isProxy(value) || Object.getPrototypeOf(value) !== Object.prototype
    || Reflect.ownKeys(value).some(key => typeof key !== 'string' || !fields.includes(key)
      || !Object.getOwnPropertyDescriptor(value, key)?.enumerable
      || !Object.hasOwn(Object.getOwnPropertyDescriptor(value, key), 'value'))
    || required.some(key => !Object.hasOwn(value, key))) fail();
  return value;
}
const acquisitionGuidance = "Requesting that a present NPC invent or first tell a new explicitly fictional story is ordinary conversation, even when the request describes three ordered causal events. It does not select cooperative rephrasing of an already delivered story: do not demand existing source refs or a completion criterion for that acquisition request. Let the NPC freely respond, decline, or remain silent; do not assume a story was told. Only an actual invitation to jointly rephrase an existing heard script selects ordinaryAttempt and retains every authenticated-source, voluntary-participation, and independent completion-criterion requirement. This distinction explains the existing contract; it authorizes no action, consent, source, result or policy change.";
const dataFields = ['viewpointActorId', 'rawInput', 'scene', 'contractVersion', 'playerTextMagicVersion', 'magic',
  'playerTextSwapVersion', 'playerRuntimeSelfServiceVersion', 'playerRuntimeOfferedInspectionVersion',
  'postureActionVersion', 'postureActions', 'outputContractVersion', 'dialogueContextVersion', 'initialRunPolicy', 'intentContractVersion', 'runBoundary'];

export function requireServicePrincipal(id) {
  if (id !== 'world_adjudicator') fail('SERVICE_UNAVAILABLE');
  return principal;
}
function intentContext(packet) {
  const { viewpointActorId, initialRunPolicy, ...data } = packet.data;
  const pin = relationshipContextPin(packet).relationshipContextVersion === 1
    ? relationshipPacketPolicy(packet, initialRunPolicy) : {};
  return buildNarrativeContext({ role: 'intent_parser', ...pin, scope: { actorId: viewpointActorId,
    branchId: packet.scope.branchId, generation: packet.scope.generation, revision: packet.scope.revision }, data: pin.relationshipContextVersion === 1 ? { ...data, initialRunPolicy } : data });
}

// Wire reconstruction is not issuance authority. Engine/turn-store preflight
// independently proves this exact context belongs to the immutable root and job.
export function buildServiceTaskContext(input) {
  record(input, ['version', 'role', 'principal', 'slot', 'scope', 'data', 'systemPolicySeal', 'relationshipContextVersion', 'executionRevision', 'purpose'],
    ['version', 'role', 'principal', 'slot', 'scope', 'data']);
  record(input.principal, ['kind', 'id']);
  requireServicePrincipal(input.principal.id);
  if ([1, 2, 3, 4].includes(input.version) && Object.hasOwn(input, 'purpose')) fail();
  if (input.version === 5 || input.slot === SOFT_SLOT) return buildCooperativeRephraseContext(input);
  if (input.version === 4 || input.slot === INITIAL_BOUNDARY_REVIEW_SLOT) return buildInitialBoundaryReviewContext(input);
  record(input.data, [...dataFields, ...([6, 7].includes(input.version) ? ['ordinarySources', 'ordinarySourceSelection', 'acquisitionGuidance'] : []),
    ...(input.version === 7 ? ['authoredMagic', 'openActionVersion', 'openActionDeferralVersion', 'lastCompletedPublicEvent', 'ordinaryAddressVersion', 'roomGroupSpeechVersion', 'roomSpeechCompositionVersion', 'ordinaryDialogueSequenceVersion', 'ordinaryLocalApproachVersion', 'localReadinessHostIntentVersion', 'localTravelAttemptVersion', 'localConditionalWaitVersion', 'ordinaryLocalAmbientSpeechVersion', 'ordinaryLocalSearchConversationVersion'] : [])], ['viewpointActorId', 'rawInput', 'scene', 'contractVersion', 'dialogueContextVersion', 'initialRunPolicy']);
  const relationship = relationshipContextPin(input).relationshipContextVersion === 1
    ? relationshipPacketPolicy(input, input.data.initialRunPolicy) : {};
  const soft = hasSoftRuntime(relationship.executionRevision?.revisionId);
  const admission = hasIntentAdmissionRuntime(relationship.executionRevision);
  if (soft ? input.purpose !== (admission ? INTENT_ADMISSION_PURPOSE : 'intent-plan@2') : Object.hasOwn(input, 'purpose')) fail();
  const intentPlan = hasIntentRuntime(relationship.executionRevision?.revisionId);
  if (intentPlan ? input.data.intentContractVersion !== (soft ? 2 : 1) : Object.hasOwn(input.data, 'intentContractVersion')) fail();
  if (input.version !== (admission ? 7 : soft ? 6 : intentPlan ? 3 : relationship.relationshipContextVersion === 1 ? 2 : 1) || input.role !== 'world_adjudicator' || input.principal.kind !== 'service' || input.slot !== 'intent') fail();
  record(input.scope, ['principalId', 'branchId', 'generation', 'revision']);
  if (input.scope.principalId !== WORLD_SERVICE_PRINCIPAL) fail();
  record(input.data, [...dataFields, ...([6, 7].includes(input.version) ? ['ordinarySources', 'ordinarySourceSelection', 'acquisitionGuidance'] : []),
    ...(input.version === 7 ? ['authoredMagic', 'openActionVersion', 'openActionDeferralVersion', 'lastCompletedPublicEvent', 'ordinaryAddressVersion', 'roomGroupSpeechVersion', 'roomSpeechCompositionVersion', 'ordinaryDialogueSequenceVersion', 'ordinaryLocalApproachVersion', 'localReadinessHostIntentVersion', 'localTravelAttemptVersion', 'localConditionalWaitVersion', 'ordinaryLocalAmbientSpeechVersion', 'ordinaryLocalSearchConversationVersion'] : [])], ['viewpointActorId', 'rawInput', 'scene', 'contractVersion', 'dialogueContextVersion', 'initialRunPolicy']);
  if (input.data.contractVersion !== (admission ? 9 : soft ? 8 : intentPlan ? 5 : 4) || input.data.dialogueContextVersion !== 1) fail();
  if (Object.hasOwn(input.data, 'lastCompletedPublicEvent')) {
    const event = record(input.data.lastCompletedPublicEvent, ['version', 'kind']);
    if (relationship.executionRevision?.revisionId !== EVENT_DIRECTOR_RUNTIME_REVISION
      || event.version !== 1 || event.kind !== 'broadcast') fail();
  }
  if (Object.hasOwn(input.data, 'ordinaryAddressVersion') && (![1, 2, 3].includes(input.data.ordinaryAddressVersion)
    || relationship.executionRevision?.revisionId !== EVENT_DIRECTOR_RUNTIME_REVISION)) fail();
  if (Object.hasOwn(input.data, 'openActionVersion') && (input.data.openActionVersion !== 1
    || !supportsOpenPlayerAction(relationship.executionRevision?.revisionId))) fail();
  if (Object.hasOwn(input.data, 'roomGroupSpeechVersion') && (input.data.roomGroupSpeechVersion !== 1
    || input.data.ordinaryAddressVersion !== 3 || relationship.executionRevision?.revisionId !== EVENT_DIRECTOR_RUNTIME_REVISION)) fail();
  if (Object.hasOwn(input.data, 'roomSpeechCompositionVersion') && (![1,2].includes(input.data.roomSpeechCompositionVersion)
     || input.version !== 7 || input.data.ordinaryAddressVersion!==3 || relationship.executionRevision?.revisionId!==EVENT_DIRECTOR_RUNTIME_REVISION
     || input.data.roomGroupSpeechVersion !== (input.data.roomSpeechCompositionVersion===1 ? 1 : undefined) || input.data.ordinaryDialogueSequenceVersion !== undefined
    || requiresInitialBoundaryReview(adjudicationPolicy(input.data)) || !roomSpeechCompositionSource(input.data.rawInput,input.data.scene,input.data.roomSpeechCompositionVersion))) fail();
  if (Object.hasOwn(input.data, 'ordinaryDialogueSequenceVersion') && (!ORDINARY_DIALOGUE_SEQUENCE_VERSIONS.includes(input.data.ordinaryDialogueSequenceVersion)
    || input.data.ordinaryAddressVersion !== 3 || relationship.executionRevision?.revisionId !== EVENT_DIRECTOR_RUNTIME_REVISION)) fail();
  if (input.data.ordinaryDialogueSequenceVersion === 3 && (Object.hasOwn(input.data, 'roomGroupSpeechVersion')
    || !ordinaryRoomShiftSource(input.data.rawInput, input.data.scene))) fail();
  if (input.data.ordinaryDialogueSequenceVersion === 4 && (input.data.roomGroupSpeechVersion !== 1
    || !ordinaryLocalSpeechSource(input.data.rawInput, input.data.scene))) fail();
  if (isLocalComposedDialogueSequence(input.data.ordinaryDialogueSequenceVersion) && (input.version !== 7
    || requiresInitialBoundaryReview(adjudicationPolicy(input.data)) || !localGroupContinuationPlan(input.data))) fail();
  if (input.data.ordinaryDialogueSequenceVersion === 5 && (Object.hasOwn(input.data, 'roomGroupSpeechVersion')
    || !observedOrientationSequenceDomain(input.data.rawInput))) fail();
  if (input.data.ordinaryDialogueSequenceVersion === 6 && (Object.hasOwn(input.data, 'roomGroupSpeechVersion')
    || !localPointReplySequenceDomain(input.data.rawInput) || !ordinaryDialogueSequence(input.data.rawInput, input.data.scene, undefined, 6))) fail();
  if ([7,8].includes(input.data.ordinaryDialogueSequenceVersion) && (input.version!==7 || input.data.roomGroupSpeechVersion!==undefined
    || input.data.authoredMagic!==undefined || requiresInitialBoundaryReview(adjudicationPolicy(input.data))
    || !ordinaryDialogueSequence(input.data.rawInput,input.data.scene,undefined,input.data.ordinaryDialogueSequenceVersion))) fail();
  if (Object.hasOwn(input.data, 'ordinaryLocalApproachVersion') && (![1,2,3].includes(input.data.ordinaryLocalApproachVersion)
    || input.data.ordinaryAddressVersion !== 3 || input.data.openActionVersion !== 1 || input.data.roomGroupSpeechVersion !== undefined
    || input.data.ordinaryDialogueSequenceVersion !== 1 || !localApproachDomain(input.data.rawInput,input.data.ordinaryLocalApproachVersion)
     || input.data.ordinaryLocalApproachVersion!==1 && !ordinaryLocalApproachSource(input.data.rawInput,input.data.scene,input.data.ordinaryLocalApproachVersion))) fail();
  if (Object.hasOwn(input.data, 'ordinaryLocalSearchConversationVersion') && (input.data.ordinaryLocalSearchConversationVersion !== 1
    || input.data.ordinaryAddressVersion !== 3 || input.data.openActionVersion !== 1 || input.data.roomGroupSpeechVersion !== undefined
    || input.data.ordinaryLocalApproachVersion !== undefined || input.data.ordinaryLocalAmbientSpeechVersion !== undefined
    || input.data.ordinaryDialogueSequenceVersion !== 1 || !localSearchConversationDomain(input.data.rawInput))) fail();
  if (Object.hasOwn(input.data, 'ordinaryLocalAmbientSpeechVersion') && (![1,2,3,4,5,6,7,8,9].includes(input.data.ordinaryLocalAmbientSpeechVersion)
    || input.data.ordinaryAddressVersion !== 3 || input.data.openActionVersion !== 1 || input.data.roomGroupSpeechVersion !== undefined
    || input.data.ordinaryLocalApproachVersion !== undefined || input.data.ordinaryDialogueSequenceVersion !== 1
    || !localAmbientSpeechDomain(input.data.rawInput,input.data.ordinaryLocalAmbientSpeechVersion)
    || input.data.ordinaryLocalAmbientSpeechVersion!==1 && !ordinaryLocalAmbientSpeechSource(input.data.rawInput,input.data.scene,input.data.ordinaryLocalAmbientSpeechVersion))) fail();
  if (Object.hasOwn(input.data, 'authoredMagic') && !isAuthoredMagicContext(input.data.authoredMagic)) fail();
  if (typeof input.data.viewpointActorId !== 'string' || !input.data.viewpointActorId
    || typeof input.scope.branchId !== 'string' || !input.scope.branchId
    || !Number.isSafeInteger(input.scope.generation) || input.scope.generation < 1
    || !Number.isSafeInteger(input.scope.revision) || input.scope.revision < 0) fail();
  if (intentPlan && (typeof input.data.rawInput !== 'string' || !input.data.rawInput.trim() || input.data.rawInput.length > 2000
    || !input.data.scene || Object.getPrototypeOf(input.data.scene) !== Object.prototype
    || !Array.isArray(input.data.scene.nearby) || !Array.isArray(input.data.scene.adjacent))) fail();
  const policy = assertInitialRunPolicy(input.data.initialRunPolicy);
  validateRunBoundary(input.data, relationship.executionRevision?.revisionId);
  if (Object.hasOwn(input.data, 'openActionDeferralVersion') && (!supportsOpenActionDeferral(input.data)
    || deferredOpenActionOffset(input.data.rawInput) === undefined || input.data.roomGroupSpeechVersion !== undefined
    || input.data.ordinaryDialogueSequenceVersion !== undefined || input.data.ordinaryLocalApproachVersion !== undefined
    || input.data.ordinaryLocalAmbientSpeechVersion !== undefined || input.data.ordinaryLocalSearchConversationVersion !== undefined
    || input.data.localTravelAttemptVersion !== undefined || input.data.localConditionalWaitVersion !== undefined)) fail();
  if ([4,5,6,7,8,9].includes(input.data.ordinaryLocalAmbientSpeechVersion) && (!isHostBoundInitialIntent(input)
    || [4,6,7].includes(input.data.ordinaryLocalAmbientSpeechVersion) && input.data.authoredMagic!==undefined
    || requiresInitialBoundaryReview(adjudicationPolicy(input.data)))) fail();
  if (Object.hasOwn(input.data,'localReadinessHostIntentVersion') && (!isHostBoundReadinessIntent(input)
    || input.data.ordinaryLocalApproachVersion!==3 || requiresInitialBoundaryReview(adjudicationPolicy(input.data))
    || !proveReadinessHostIntent(input.data))) fail();
  if (Object.hasOwn(input.data,'localTravelAttemptVersion') && (input.version!==7 || ![1,2].includes(input.data.localTravelAttemptVersion)
    || relationship.executionRevision?.revisionId!==EVENT_DIRECTOR_RUNTIME_REVISION || input.data.ordinaryAddressVersion!==3
    || input.data.openActionVersion!==1 || input.data.roomGroupSpeechVersion!==(input.data.localTravelAttemptVersion===1?1:undefined)
    || input.data.ordinaryDialogueSequenceVersion!==undefined || input.data.ordinaryLocalApproachVersion!==undefined || input.data.ordinaryLocalAmbientSpeechVersion!==undefined
    || input.data.ordinaryLocalSearchConversationVersion!==undefined || input.data.authoredMagic!==undefined
    || requiresInitialBoundaryReview(adjudicationPolicy(input.data)) || !localTravelAttemptSource(input.data.rawInput,input.data.scene,input.data.localTravelAttemptVersion,input.data.viewpointActorId))) fail();
  if (Object.hasOwn(input.data,'localConditionalWaitVersion') && (input.version!==7 || input.data.localConditionalWaitVersion!==1
    || relationship.executionRevision?.revisionId!==EVENT_DIRECTOR_RUNTIME_REVISION || input.data.ordinaryAddressVersion!==3
    || input.data.openActionVersion!==1 || input.data.roomGroupSpeechVersion!==undefined || input.data.ordinaryDialogueSequenceVersion!==undefined
    || input.data.localTravelAttemptVersion!==undefined || input.data.ordinaryLocalApproachVersion!==undefined
    || input.data.ordinaryLocalAmbientSpeechVersion!==undefined || input.data.ordinaryLocalSearchConversationVersion!==undefined
    || input.data.authoredMagic!==undefined || requiresInitialBoundaryReview(adjudicationPolicy(input.data))
    || !localConditionalWaitSource(input.data.rawInput,input.data.scene,input.data.viewpointActorId))) fail();
  if (policy === undefined || policy.version !== (relationship.relationshipContextVersion === 1 ? 2 : 1)) fail();
  if (soft) validateOrdinarySources(input.data.ordinarySources, relationship.executionRevision?.revisionId);
  if (hasSemanticOrdinaryRuntime(relationship.executionRevision))
    validateOrdinarySourceSelection(input.data.ordinarySourceSelection, input.data.ordinarySources);
  else if (Object.hasOwn(input.data, 'ordinarySourceSelection')) fail();
  const semanticOrdinary = relationship.executionRevision?.revisionId === SEMANTIC_ORDINARY_RUNTIME_REVISION;
  if (Object.hasOwn(input.data, 'acquisitionGuidance') && (!semanticOrdinary || input.data.acquisitionGuidance !== acquisitionGuidance)) fail();
  const { viewpointActorId, initialRunPolicy, ...intentData } = input.data;
  if (semanticOrdinary) intentData.acquisitionGuidance = acquisitionGuidance;
  const intent = intentPlan ? { scope: { actorId: viewpointActorId }, data: intentData } : intentContext(input);
  const packet = Object.freeze({ version: admission ? 7 : soft ? 6 : intentPlan ? 3 : relationship.relationshipContextVersion === 1 ? 2 : 1, role: 'world_adjudicator', principal, slot: 'intent', ...(soft ? { purpose: admission ? INTENT_ADMISSION_PURPOSE : 'intent-plan@2' } : {}), ...relationship,
    scope: Object.freeze({ ...input.scope }),
    data: Object.freeze({ viewpointActorId: intent.scope.actorId, ...intent.data, initialRunPolicy: policy }),
    ...(Object.hasOwn(input, 'systemPolicySeal') ? { systemPolicySeal: Object.freeze(validateSystemSeal(input.systemPolicySeal)) } : {}) });
  const packetBytes = Buffer.byteLength(JSON.stringify(packet), 'utf8');
  const packetLimit = relationship.relationshipContextVersion === 1 ? RELATIONSHIP_CONTEXT_BUDGETS.narrative : 48000;
  if (packetBytes > packetLimit) {
    if (hasSemanticOrdinaryRuntime(relationship.executionRevision))
      throw Object.assign(new Error('本次完整意图上下文超过固定字节容量；没有裁剪来源正文，也没有把容量不足说成缺少来源。'),
        { code: 'INVALID_AGENT_JOB', reason: 'context_capacity_exceeded', limitBytes: packetLimit, actualBytes: packetBytes });
    fail();
  }
  return packet;
}

export const isHostBoundReadinessIntent = packet => packet?.version===7 && packet.role==='world_adjudicator'
  && packet.slot==='intent' && packet.data?.localReadinessHostIntentVersion===1;
export function hostBoundReadinessIntent(context) {
  const packet=buildServiceTaskContext(context);
  if (!isHostBoundReadinessIntent(packet)) fail();
  return validateServiceTaskOutput(packet,readinessApproachPlan(proveReadinessHostIntent(packet.data)));
}

export const isHostBoundInitialIntent = packet => isHostBoundReadinessIntent(packet) || packet?.version===7
  && packet.role==='world_adjudicator' && packet.slot==='intent'
  && ([1,2].includes(packet.data?.roomSpeechCompositionVersion) || [7,8].includes(packet.data?.ordinaryDialogueSequenceVersion) || isLocalComposedDialogueSequence(packet.data?.ordinaryDialogueSequenceVersion) || [4,5,6,7,8,9].includes(packet.data?.ordinaryLocalAmbientSpeechVersion) || [1,2].includes(packet.data?.localTravelAttemptVersion) || packet.data?.localConditionalWaitVersion===1);
function initialHostPlan(packet) {
  if ([1,2].includes(packet.data.roomSpeechCompositionVersion))
     return roomSpeechCompositionPlan(roomSpeechCompositionSource(packet.data.rawInput,packet.data.scene,packet.data.roomSpeechCompositionVersion));
  if (isLocalComposedDialogueSequence(packet.data.ordinaryDialogueSequenceVersion)) return localGroupContinuationPlan(packet.data);
  if ([7,8].includes(packet.data.ordinaryDialogueSequenceVersion)) {
    const {rawInput,scene,ordinaryDialogueSequenceVersion:version}=packet.data, proof=ordinaryDialogueSequence(rawInput,scene,undefined,version);
    const summary=version===8 ? '回应当前同室的对话者，望向本地楼梯，再说出原提议。' : '向当前同室问话者回应，看向对方，再说出原提议。';
    return {type:'plan',route:'steps',summary,activitySelection:{kind:'ordinary'},steps:[
      {text:rawInput,condition:'always',intent:{type:'conversation',summary,targetId:proof.targetId,playerText:proof.parts[0].text}}]};
  }
  if (packet.data.localConditionalWaitVersion===1)
    return localConditionalWaitPlan(localConditionalWaitSource(packet.data.rawInput,packet.data.scene,packet.data.viewpointActorId));
  if ([1,2].includes(packet.data.localTravelAttemptVersion))
    return localTravelAttemptPlan(localTravelAttemptSource(packet.data.rawInput,packet.data.scene,packet.data.localTravelAttemptVersion,packet.data.viewpointActorId));
  if (packet.data.ordinaryLocalAmbientSpeechVersion===7)
    return standaloneWaitHostPlan(ordinaryLocalAmbientSpeechSource(packet.data.rawInput,packet.data.scene,7));
  if (packet.data.ordinaryLocalAmbientSpeechVersion===6)
    return waitRoomQuestionHostPlan(ordinaryLocalAmbientSpeechSource(packet.data.rawInput,packet.data.scene,6));
  if ([5,8,9].includes(packet.data.ordinaryLocalAmbientSpeechVersion)) {
    const version=packet.data.ordinaryLocalAmbientSpeechVersion;
    const [proof]=ordinaryLocalAmbientSpeechSource(packet.data.rawInput,packet.data.scene,version);
    const summary=version===9 ? '朝刚才的方向望去，让双手露着并说出原话。'
      : version===8 ? '留在原地，朝刚才的方向望去并说出原话。' : '在原处喊出自己的原话，不指定交谈对象。';
    return {type:'plan',route:'steps',summary,activitySelection:{kind:'ordinary'},
      steps:[{text:proof.text,condition:'always',intent:{type:proof.type,summary}}]};
  }
  return isHostBoundReadinessIntent(packet) ? readinessApproachPlan(proveReadinessHostIntent(packet.data))
    : openOrientationHostPlan(ordinaryLocalAmbientSpeechSource(packet.data.rawInput,packet.data.scene,4));
}
export function hostBoundInitialIntent(context) {
  const packet=buildServiceTaskContext(context);
  if (!isHostBoundInitialIntent(packet)) fail();
  return validateServiceTaskOutput(packet,initialHostPlan(packet));
}

export function validateServiceTaskOutput(context, candidate, scope = context.scope) {
  const packet = buildServiceTaskContext(context);
  if (!isDeepStrictEqual(packet.scope, scope)) fail('INVALID_AGENT_OUTPUT', Object.freeze({ rule: 'intent-service-scope' }));
  if (isHostBoundInitialIntent(packet) && !isDeepStrictEqual(candidate,initialHostPlan(packet))) fail('INVALID_AGENT_OUTPUT');
  try {
    if (packet.version === 5) return validateCooperativeRephraseCandidate(candidate, packet.data);
    if (packet.version === 4) {
      record(candidate, ['type', 'summary', 'assessments']);
      if (candidate.type !== 'initial_boundary_review' || typeof candidate.summary !== 'string' || !candidate.summary.trim()
        || candidate.summary.length > 400 || /[<>\u0000-\u001f\u007f]/u.test(candidate.summary)) fail('INVALID_AGENT_OUTPUT');
      validateInitialBoundaryAssessments(adjudicationPolicy(packet.data), candidate.assessments);
      return structuredClone(candidate);
    }
    const output = packet.version === 7 ? ([1,2].includes(packet.data.localTravelAttemptVersion) || packet.data.localConditionalWaitVersion===1) ? validateIntentAdmission(candidate,packet.data)
        : validateCommunicationPlan(validateIntentAdmission(projectObservedOrientationCandidate(projectLocalSpeechCandidate(projectOrdinaryRoomShiftCandidate(candidate, packet.data), packet.data), packet.data), packet.data), packet.data)
      : [3, 6].includes(packet.version) ? validateIntentPlan(candidate, packet.data)
      : validateNarrativeOutput(intentContext(packet), candidate);
    if (Buffer.byteLength(JSON.stringify(output), 'utf8') > ([3, 6, 7].includes(packet.version) ? 16384 : 6000)) fail('INVALID_AGENT_OUTPUT', Object.freeze({ rule: 'intent-service-output-cap' }));
    return output;
  } catch (error) { fail('INVALID_AGENT_OUTPUT', softBoundaryDiagnostic(error) ?? intentAdmissionDiagnostic(error) ?? intentPlanDiagnostic(error) ?? initialBoundaryAssessmentDiagnostic(error) ?? serviceTaskOutputDiagnostic(error)); }
}

// This is the SAME service principal, with one finite source-authenticated
// pre-publication slot. Proposals/reviews never enter the world as actions.
export function initialBoundaryReviewProposal(tasks) {
  const scene = tasks.find(task => task.id === 'scene');
  const document = tasks.find(task => task.id === 'scene-repair')?.result || scene?.result
    || (scene?.outputContractVersion === 1 ? hostSceneDocument(scene.context.data.events) : undefined);
  if (!document || !scene?.context?.data?.events) fail();
  return { performances: tasks.filter(task => task.role === 'player_performance' && task.result)
    .map(task => ({ slot: task.id, result: { action: task.result.action, ...(task.result.utterance ? { utterance: task.result.utterance } : {}) } })),
    scene: structuredClone(mergeHostSceneEvents(document, scene.context.data.customEventIds || [])), events: structuredClone(scene.context.data.events) };
}
function buildInitialBoundaryReviewContext(input) {
  record(input.data, ['viewpointActorId', 'proposed', 'contractVersion', 'dialogueContextVersion', 'initialRunPolicy', 'runBoundary'],
    ['viewpointActorId', 'proposed', 'contractVersion', 'dialogueContextVersion', 'initialRunPolicy']);
  record(input.scope, ['principalId', 'branchId', 'generation', 'revision']);
  const policy = assertInitialRunPolicy(input.data.initialRunPolicy);
  const relationship = relationshipPacketPolicy(input, policy);
  validateRunBoundary(input.data, relationship.executionRevision?.revisionId);
  if (![CASE_BOUNDARY_RUNTIME_REVISION, SOFT_RUNTIME_REVISION, EXPLICIT_INTENT_RUNTIME_REVISION, ORDINARY_PLAN_RUNTIME_REVISION, SEMANTIC_ORDINARY_RUNTIME_REVISION, SEMANTIC_ADMISSION_RUNTIME_REVISION, INTENT_OBJECT_RUNTIME_REVISION, EXPLICIT_STANDARD_RUNTIME_REVISION, PLAN_CARDINALITY_RUNTIME_REVISION, UNIQUE_RECIPIENT_RUNTIME_REVISION, ATOMIC_SOURCE_RUNTIME_REVISION, LOSSLESS_PLAN_RUNTIME_REVISION, ATOMIC_PLAN_RUNTIME_REVISION, SOFT_REFERENCE_RUNTIME_REVISION, SCREEN_BROADCAST_RUNTIME_REVISION, SOURCE_ACQUISITION_RUNTIME_REVISION, TRUSTED_COMMUNICATION_RUNTIME_REVISION, KNOWN_TARGET_RUNTIME_REVISION, CAPACITY_RUNTIME_REVISION, PUBLICATION_RUNTIME_REVISION, ADMISSION_RUNTIME_REVISION, EVENT_DIRECTOR_RUNTIME_REVISION].includes(relationship.executionRevision?.revisionId) || !requiresInitialBoundaryReview(adjudicationPolicy(input.data))
    || input.version !== 4 || input.role !== 'world_adjudicator' || input.principal.kind !== 'service'
    || input.slot !== INITIAL_BOUNDARY_REVIEW_SLOT || input.scope.principalId !== WORLD_SERVICE_PRINCIPAL
    || typeof input.scope.branchId !== 'string' || !input.scope.branchId
    || !Number.isSafeInteger(input.scope.generation) || input.scope.generation < 1
    || !Number.isSafeInteger(input.scope.revision) || input.scope.revision < 0
    || input.data.contractVersion !== 6 || input.data.dialogueContextVersion !== 1
    || typeof input.data.viewpointActorId !== 'string' || !input.data.viewpointActorId) fail();
  record(input.data.proposed, ['performances', 'scene', 'events']);
  if (!Array.isArray(input.data.proposed.performances) || input.data.proposed.performances.length > 3
    || !input.data.proposed.performances.length || !Array.isArray(input.data.proposed.events)) fail();
  const packet = Object.freeze({ ...input, ...relationship, principal,
    data: Object.freeze({ ...input.data, initialRunPolicy: policy }), scope: Object.freeze({ ...input.scope }),
    ...(Object.hasOwn(input, 'systemPolicySeal') ? { systemPolicySeal: Object.freeze(validateSystemSeal(input.systemPolicySeal)) } : {}) });
  if (Buffer.byteLength(JSON.stringify(packet), 'utf8') > RELATIONSHIP_CONTEXT_BUDGETS.narrative) fail();
  return packet;
}

// Diagnostics describe only the authenticated bounded window, never hidden older
// history or an assertion that all heard statements are fictional/authorized actions.
export function validateOrdinarySourceSelection(selection, sources) {
  record(selection, ['status', 'capacity', 'maxSelected', 'scanned', 'eligibleInWindow', 'oversizeInWindow', 'mayHaveEarlier']);
  if (selection.capacity !== 16 || selection.maxSelected !== 3 || !Number.isSafeInteger(selection.scanned) || selection.scanned < 0 || selection.scanned > 33
    || !Number.isSafeInteger(selection.eligibleInWindow) || selection.eligibleInWindow < 0
    || !Number.isSafeInteger(selection.oversizeInWindow) || selection.oversizeInWindow < 0
    || selection.eligibleInWindow + selection.oversizeInWindow > selection.scanned
    || selection.mayHaveEarlier !== (selection.scanned === 33)
    || sources.length !== Math.min(16, selection.eligibleInWindow)) fail();
  const status = selection.eligibleInWindow ? selection.eligibleInWindow > 16 ? 'bounded_selection' : selection.eligibleInWindow > 3 ? 'selection_required' : 'available'
    : selection.oversizeInWindow ? 'source_capacity_exceeded' : 'no_candidate_in_window';
  if (selection.status !== status && !(selection.status === 'unavailable_body' && selection.scanned === 0)) fail();
  return structuredClone(selection);
}
export function validateOrdinarySources(sources, revisionId) {
  const semantic = hasSemanticOrdinaryRuntime(revisionId);
  if (!Array.isArray(sources) || isProxy(sources) || sources.length > (semantic ? 16 : 3) || Reflect.ownKeys(sources).length !== sources.length + 1) fail();
  let chars = 0; const refs = new Set();
  for (const source of sources) {
    record(source, ['ref', 'text']);
    if (typeof source.ref !== 'string' || !(semantic ? /^s(?:[1-9]|1[0-6])$/u : /^s[1-3]$/u).test(source.ref) || refs.has(source.ref)
      || typeof source.text !== 'string' || !source.text.trim() || (!semantic && !['虚构练习短文：', '这是虚构练习：'].some(prefix => source.text.includes(prefix))) || source.text.length > 512
      || /[<>\u0000-\u001f\u007f]/u.test(source.text)) fail();
    refs.add(source.ref); chars += source.text.length;
  }
  if (chars > (semantic ? 8192 : 1536)) fail(); return structuredClone(sources);
}
function buildCooperativeRephraseContext(input) {
  if (input.version !== 5 || input.role !== 'world_adjudicator' || input.slot !== SOFT_SLOT || input.purpose !== SOFT_PURPOSE
    || input.principal.kind !== 'service') fail();
  record(input.scope, ['principalId', 'branchId', 'generation', 'revision']);
  if (input.scope.principalId !== WORLD_SERVICE_PRINCIPAL || typeof input.scope.branchId !== 'string'
    || !Number.isSafeInteger(input.scope.generation) || input.scope.generation < 1
    || !Number.isSafeInteger(input.scope.revision) || input.scope.revision < 0) fail();
  record(input.data, ['contractVersion', 'dialogueContextVersion', 'initialRunPolicy', 'viewpointActorId', 'attempt', 'scriptSpeakers', 'prefix', 'sources']);
  const relationship = relationshipPacketPolicy(input, input.data.initialRunPolicy);
  if (!hasSoftRuntime(relationship.executionRevision?.revisionId) || input.data.contractVersion !== 7
    || input.data.dialogueContextVersion !== 1 || typeof input.data.viewpointActorId !== 'string') fail();
  const policy = assertInitialRunPolicy(input.data.initialRunPolicy);
  // Candidate validator authenticates exact finite source DTOs without inventing
  // a dummy outcome or requiring a model result at input construction time.
  validateCooperativeRephraseCandidate({ type: 'ordinary_attempt_unresolved', version: 1, attemptRef: 'a1',
    reason: 'insufficient_source', sourceRefs: input.data.sources.map(row => row.ref) }, input.data);
  record(input.data.prefix, ['baseCommitRef', 'stage', 'receiptHash', 'stateHash']);
  if (!Number.isSafeInteger(input.data.prefix.stage) || input.data.prefix.stage < 0 || input.data.prefix.stage > 3
    || !['receiptHash', 'stateHash'].every(key => /^[a-f0-9]{64}$/u.test(input.data.prefix[key]))) fail();
  const packet = { version: 5, role: 'world_adjudicator', principal, slot: SOFT_SLOT, purpose: SOFT_PURPOSE,
    ...relationship, scope: { ...input.scope }, data: { ...structuredClone(input.data), initialRunPolicy: policy },
    ...(Object.hasOwn(input, 'systemPolicySeal') ? { systemPolicySeal: validateSystemSeal(input.systemPolicySeal) } : {}) };
  if (Buffer.byteLength(JSON.stringify(packet), 'utf8') > 49152) fail();
  return Object.freeze(packet);
}
