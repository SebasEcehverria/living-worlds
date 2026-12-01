const GameSave = require('../models/GameSave');
const SideQuest = require('../models/SideQuest');

function contains(text, words) {
  const lower = text.toLowerCase();

  return words.some(word => lower.includes(word));
}

// Produce a safe, contextual response when Qwen is unavailable.
// Never invent rewards, progress, or new facts.
async function generateFallbackDialogue({
  npc,
  gameSaveId,
  playerMessage
}) {
  const save = await GameSave.findById(gameSaveId)
    .lean();

  const playerName = save?.playerName || 'traveler';

  const activeQuest = await SideQuest.findOne({
    gameSaveId,
    npcId: npc._id,
    status: 'active'
  }).lean();

  const completedQuest = await SideQuest.findOne({
    gameSaveId,
    npcId: npc._id,
    status: 'completed'
  })
    .sort({ completedAt: -1 })
    .lean();

  const message = playerMessage.toLowerCase();

  // =====================================
  // ACTIVE QUEST CONTEXT
  // =====================================

  if (
    activeQuest &&
    contains(message, [
      'quest',
      'adventure',
      'investigate',
      'objective',
      'what next',
      'help'
    ])
  ) {
    const nextObjective =
      activeQuest.objectives?.find(
        objective => !objective.completed
      );

    return (
      `We still have the matter of ` +
      `"${activeQuest.title}" to resolve, ${playerName}. ` +
      (nextObjective
        ? `Your next task is to ${nextObjective.description.charAt(0).toLowerCase()}${nextObjective.description.slice(1)}`
        : `Let us review what we have learned so far.`)
    );
  }

  // =====================================
  // COMPLETED QUEST MEMORY
  // =====================================

  if (
    completedQuest &&
    contains(message, [
      'remember',
      'completed',
      'helped you',
      'last quest',
      'past adventure'
    ])
  ) {
    return (
      `Of course I remember, ${playerName}. ` +
      `You helped complete "${completedQuest.title}". ` +
      `That is not something I would easily forget.`
    );
  }

  // =====================================
  // NPC-SPECIFIC RESPONSES
  // =====================================

  if (npc.name === 'Elden') {
    if (
      contains(message, [
        'heart',
        'spiral',
        'ward',
        'relic',
        'ancient',
        'manuscript'
      ])
    ) {
      return (
        `An intriguing question, ${playerName}. ` +
        `The ancient texts contain many theories about ` +
        `the Heart of the World, but I must examine ` +
        `my notes before drawing any conclusions.`
      );
    }

    return (
      `There are still many mysteries waiting to be ` +
      `uncovered in Eldermere, ${playerName}. ` +
      `Give me a moment to gather my thoughts.`
    );
  }

  if (npc.name === 'Lyra') {
    if (
      contains(message, [
        'forest',
        'tracks',
        'danger',
        'patrol',
        'shrine'
      ])
    ) {
      return (
        `The forest deserves caution, ${playerName}. ` +
        `I've seen enough unusual signs to know that ` +
        `we shouldn't rush to conclusions.`
      );
    }

    return (
      `I prefer to speak when I have something ` +
      `certain to say, ${playerName}. ` +
      `For now, keep your eyes open.`
    );
  }

  if (npc.name === 'Garrick') {
    if (
      contains(message, [
        'shipment',
        'wagon',
        'maren',
        'merchant',
        'road'
      ])
    ) {
      return (
        `That missing shipment still weighs on my mind, ` +
        `${playerName}. The forest road has caused ` +
        `enough trouble already, and I'd rather not ` +
        `spread rumors without evidence.`
      );
    }

    return (
      `Well, ${playerName}, there is never a dull day ` +
      `in Eldermere! Give me a moment to gather ` +
      `my thoughts, and we'll continue our conversation.`
    );
  }

  return (
    `I hear you, ${playerName}. ` +
    `Give me a moment to consider what you've said.`
  );
}

module.exports = {
  generateFallbackDialogue
};