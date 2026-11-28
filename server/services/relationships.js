
const NPCRelationship = require('../models/NPCRelationship');

// Create or retrieve the relationship
async function getOrCreateRelationship(gameSaveId, npcId) {
  return NPCRelationship.findOneAndUpdate(
    {
      gameSaveId,
      npcId
    },
    {
      $setOnInsert: {
        gameSaveId,
        npcId,
        trust: 50,
        memories: []
      }
    },
    {
      upsert: true,
      new: true,
      runValidators: true
    }
  );
}

// Record an important event and award trust once
async function awardTrustForEvent({
  gameSaveId,
  npcId,
  eventKey,
  memory,
  trustChange,
  importance = 5
}) {
  await getOrCreateRelationship(gameSaveId, npcId);

  // Check and update atomically to prevent duplicate rewards
  const relationship = await NPCRelationship.findOneAndUpdate(
    {
      gameSaveId,
      npcId,
      'memories.eventKey': { $ne: eventKey }
    },
    {
      $inc: {
        trust: trustChange
      },
      $push: {
        memories: {
          eventKey,
          content: memory,
          importance
        }
      }
    },
    {
      new: true
    }
  );

  if (!relationship) {
    return {
      changed: false,
      relationship: await getOrCreateRelationship(
        gameSaveId,
        npcId
      )
    };
  }

  // Keep trust between 0 and 100
  if (relationship.trust > 100) {
    relationship.trust = 100;
    await relationship.save();
  } else if (relationship.trust < 0) {
    relationship.trust = 0;
    await relationship.save();
  }

  return {
    changed: true,
    relationship
  };
}

// Provide personal relationship context for Qwen
async function getRelationshipContext(gameSaveId, npcId) {
  const relationship = await getOrCreateRelationship(
    gameSaveId,
    npcId
  );

  const memories = relationship.memories
    .slice()
    .sort((a, b) => b.importance - a.importance)
    .slice(0, 10);

  const memoryText = memories.length
    ? memories.map(m => `- ${m.content}`).join('\n')
    : 'You do not have important memories of this player yet.';

  return `
PLAYER RELATIONSHIP:
Your trust in this player is ${relationship.trust}/100.

IMPORTANT PERSONAL MEMORIES:
${memoryText}

BEHAVIOR:
- Higher trust means a warmer, more open attitude.
- Lower trust means a more cautious attitude.
- Remember important experiences with this player.
- Never reveal numerical trust scores.
- Do not invent past events.
`;
}

module.exports = {
  getOrCreateRelationship,
  awardTrustForEvent,
  getRelationshipContext
};
