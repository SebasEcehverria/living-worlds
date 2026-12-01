const GameSave = require('../models/GameSave');
const SideQuest = require('../models/SideQuest');

// Descriptions of discoveries already supported
// by the world exploration system.
const DISCOVERY_FACTS = {
  square_listen:
    'The player overheard rumors about unusual lights near the Whispering Forest.',

  square_observe:
    'The player noticed an ancient spiral motif carved into the village fountain.',

  trading_records:
    'The player examined merchant ledgers and learned that older forest delivery routes have been abandoned.',

  trading_supplies:
    'The player discovered that Garrick has been preparing additional lanterns and emergency supplies.',

  library_manuscripts:
    'The player studied manuscripts describing ancient protective wards and the Heart of the World.',

  library_symbols:
    'The player discovered that spiral symbols appear repeatedly in records of ancient magical protections.',

  gate_pillar:
    'The player examined weathered spiral carvings on the eastern pillar of the Forest Gate.',

  gate_tracks:
    'The player discovered unusual tracks leading away from established forest paths.',

  road_mill:
    'The player investigated evidence of disturbed travelers near the abandoned mill.',

  road_creek:
    'The player discovered signs that heavy objects were dragged toward the creek.',

  shrine_altar:
    'The player examined an ancient altar bearing a warm spiral motif.',

  shrine_walls:
    'The player read inscriptions describing ancient guardians who maintained protective magic.'
};

const MAIN_QUEST_STEPS = {
  meet_elden:
    'The player has not yet accepted the Whispering Forest quest.',

  visit_garrick:
    'Elden has entrusted the player with investigating the Whispering Forest. The player must obtain Garrick’s map.',

  visit_lyra:
    'The player has obtained Garrick’s map and must speak with Lyra.',

  explore_shrine:
    'Lyra has shown the player a path to the abandoned shrine. The player must recover the relic.',

  return_to_elden:
    'The player has recovered the Ancient Relic and must return it to Elden.',

  completed:
    'The player completed the Whispering Forest quest by returning the Ancient Relic to Elden.'
};

function cleanText(value, maximum = 400) {
  if (typeof value !== 'string') {
    return '';
  }

  return value
    .replace(/[\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maximum);
}

function describeQuest(quest) {
  const title = cleanText(quest.title, 100);
  const description = cleanText(quest.description, 350);

  const objectives = (quest.objectives || [])
    .map(objective => {
      const status = objective.completed
        ? 'Completed'
        : 'Incomplete';

      return (
        `- ${status}: ` +
        cleanText(objective.description, 200)
      );
    })
    .join('\n');

  const evidence = quest.evidence
    ? '\nDiscovered evidence: ' +
      cleanText(quest.evidence, 350)
    : '';

  return `
Quest: ${title}
Status: ${quest.status}
Description: ${description}
Objectives:
${objectives}
${evidence}
`;
}

// Build a summary of the player's real game state.
async function getStoryContext(gameSaveId) {
  if (!gameSaveId) {
    return 'No game save context available.';
  }

  const save = await GameSave.findById(gameSaveId)
    .lean();

  if (!save) {
    return 'Game save not found.';
  }

  const quests = await SideQuest.find({
    gameSaveId
  })
    .sort({ discoveredAt: -1 })
    .limit(12)
    .lean();

  const location =
    save.location === 'village'
      ? 'Village Square'
      : save.location;

  const questStep = save.questStep ||
    (save.questStatus === 'completed'
      ? 'completed'
      : save.questStatus === 'active'
      ? 'visit_garrick'
      : 'meet_elden');

  const discoveryList = (save.discoveries || [])
    .filter(key => DISCOVERY_FACTS[key])
    .map(key => `- ${DISCOVERY_FACTS[key]}`);

  const activeQuests = quests.filter(
    quest => quest.status === 'active'
  );

  const completedQuests = quests.filter(
    quest => quest.status === 'completed'
  );

  const discoveredQuests = quests.filter(
    quest => quest.status === 'discovered'
  );

  return `
PLAYER'S VERIFIED GAME STATE:

Current location:
${location}

Main quest:
${MAIN_QUEST_STEPS[questStep] || 'Progress unknown.'}

Environmental discoveries:
${discoveryList.length
  ? discoveryList.join('\n')
  : 'The player has not recorded environmental discoveries.'}

ACTIVE SIDE QUESTS:
${activeQuests.length
  ? activeQuests.map(describeQuest).join('\n')
  : 'None.'}

DISCOVERED QUESTS NOT YET ACCEPTED:
${discoveredQuests.length
  ? discoveredQuests.map(quest =>
      `- ${cleanText(quest.title, 100)}`
    ).join('\n')
  : 'None.'}

RECENTLY COMPLETED SIDE QUESTS:
${completedQuests.length
  ? completedQuests.map(describeQuest).join('\n')
  : 'None.'}

IMPORTANT RULES:
- This information comes from the game database.
- Do not invent completed objectives or rewards.
- Do not claim that an undiscovered quest has been accepted.
- A player discovery is not automatically known to every NPC.
- You may discuss a discovery when the player mentions it.
- Do not pretend to have witnessed events you did not witness.
- Use the player's progress to provide relevant dialogue.
- The backend, not the AI, controls official quest changes.
`;
}

module.exports = {
  getStoryContext,
  DISCOVERY_FACTS
};