const crypto = require('crypto');

const SideQuest = require('../models/SideQuest');

const {
  getWorldContext
} = require('./qwen');

const LOCATIONS = [
  'Ancient Library',
  'Forest Gate',
  'Trading Post',
  'Village Square',
  'Forest Road'
];

const QWEN_URL =
  process.env.QWEN_API_URL ||
  'https://llm.jetstream-cloud.org/qwen-3.8-27b/v1/chat/completions';

const QWEN_MODEL =
  process.env.QWEN_MODEL || 'qwen-3.8-27b';

// =======================================
// CLEAN GENERATED TEXT
// =======================================

function clean(value, maximum) {
  if (typeof value !== 'string') {
    return '';
  }

  return value
    .replace(/[\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maximum);
}

// =======================================
// PARSE AND VALIDATE JSON
// =======================================

function parseProposal(raw) {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');

  if (start < 0 || end <= start) {
    throw new Error(
      'No complete JSON object returned.'
    );
  }

  const data = JSON.parse(
    raw.slice(start, end + 1)
  );

  const title = clean(data.title, 70);

  const description = clean(
    data.description,
    450
  );

  const clue = clean(data.clue, 350);

  const investigationLocation =
    data.investigationLocation;

  if (
    title.length < 8 ||
    description.length < 30 ||
    clue.length < 25 ||
    !LOCATIONS.includes(investigationLocation)
  ) {
    throw new Error(
      'Generated quest failed validation.'
    );
  }

  return {
    title,
    description,
    investigationLocation,
    clue
  };
}

// =======================================
// REQUEST JSON FROM QWEN
// =======================================

async function requestQuest(messages, maxTokens) {
  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    110000
  );

  try {
    const response = await fetch(QWEN_URL, {
      method: 'POST',

      headers: {
        'Content-Type': 'application/json',

        ...(process.env.QWEN_API_KEY
          ? {
              Authorization:
                `Bearer ${process.env.QWEN_API_KEY}`
            }
          : {})
      },

      body: JSON.stringify({
        model: QWEN_MODEL,

        messages,

        max_tokens: maxTokens,

        temperature: 0.4
      }),

      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(
        `Qwen HTTP ${response.status}`
      );
    }

    const data = await response.json();

    const choice = data.choices?.[0];

    const content =
      choice?.message?.content?.trim() || '';

    if (choice?.finish_reason === 'length') {
      throw new Error(
        'Qwen quest was truncated.'
      );
    }

    if (!content) {
      throw new Error(
        'Qwen returned an empty response.'
      );
    }

    return content;

  } finally {
    clearTimeout(timeout);
  }
}

// =======================================
// GENERATE QUEST PROPOSAL
// =======================================

async function generateQuestProposal({
  npc,
  playerName,
  topic
}) {
  if (process.env.QWEN_ENABLED !== 'true') {
    throw new Error(
      'AI quest generation is disabled.'
    );
  }

  const worldContext = await getWorldContext(
    npc.name,
    topic
  );

  const systemPrompt = `
You create short fantasy side quests.

Return ONLY valid JSON.

No markdown.
No explanations.
No additional text.

The JSON must contain four strings:

{
  "title": "Quest title",
  "description": "Short quest description",
  "investigationLocation": "Allowed location",
  "clue": "Evidence discovered"
}

Allowed locations:
${LOCATIONS.join(', ')}

Rules:
- Use only an allowed location.
- Follow established world lore.
- Create one small mystery or errand.
- The player investigates one location.
- The player reports findings to the quest giver.
- Do not create new NPCs or locations.
- Do not change inventory or quest state.
- Keep the response short.
`;

  const userPrompt = `
Quest giver: ${npc.name}
Player: ${playerName}
Player request: ${topic}

Relevant world lore:
${worldContext}

Generate one interesting side quest.

Keep the description to 2-3 sentences.
Keep the clue to 1-2 sentences.
`;

  const messages = [
    {
      role: 'system',
      content: systemPrompt
    },
    {
      role: 'user',
      content: userPrompt
    }
  ];

  let lastError;

  // Retry once if Qwen fails.
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      console.log(
        `Generating AI quest (attempt ${attempt}/2)...`
      );

      const maxTokens =
        attempt === 1 ? 2400 : 3500;

      const raw = await requestQuest(
        messages,
        maxTokens
      );

      const proposal = parseProposal(raw);

      console.log(
        `AI quest generated: ${proposal.title}`
      );

      return proposal;

    } catch (error) {
      lastError = error;

      console.error(
        `Quest generation attempt ${attempt} failed:`,
        error.message
      );
    }
  }

  throw lastError;
}

// =======================================
// SAVE GENERATED QUEST
// =======================================

async function discoverGeneratedQuest({
  gameSave,
  npc,
  topic
}) {
  // Check for an existing unfinished quest.
  const existing = await SideQuest.findOne({
    gameSaveId: gameSave._id,

    npcId: npc._id,

    origin: 'generated',

    status: {
      $in: ['discovered', 'active']
    }
  });

  if (existing) {
    return {
      quest: existing,
      reused: true
    };
  }

  // Generate a brand-new quest.
  const proposal = await generateQuestProposal({
    npc,
    playerName: gameSave.playerName,
    topic
  });

  const quest = await SideQuest.create({
    gameSaveId: gameSave._id,

    npcId: npc._id,

    questKey:
      `generated_${npc.name.toLowerCase()}_` +
      crypto.randomUUID().slice(0, 12),

    ...proposal,

    origin: 'generated',

    rewardTrust: 5,

    status: 'discovered',

    objectives: [
      {
        action: 'talk',

        description:
          `Accept ${npc.name}'s request.`,

        completed: false
      },

      {
        action: 'investigate',

        description:
          `Investigate ${proposal.investigationLocation}.`,

        completed: false
      },

      {
        action: 'report',

        description:
          `Return to ${npc.name} and discuss your discovery.`,

        completed: false
      }
    ]
  });

  return {
    quest,
    reused: false
  };
}

module.exports = {
  discoverGeneratedQuest,
  LOCATIONS
};