import {
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'

import './NPCChat.css'
import './SideQuests.css'
import './DialogueChoices.css'
import './DialogueStatus.css'

const npcActions = {
  meet_elden: {
    npc: 'Elden',
    action: 'start',
    label: '📜 Accept The Whispering Forest Quest'
  },
  visit_garrick: {
    npc: 'Garrick',
    action: 'get_map',
    label: '🗺️ Receive Old Forest Map'
  },
  visit_lyra: {
    npc: 'Lyra',
    action: 'ranger_clearance',
    label: '🏹 Ask Lyra for Forest Access'
  },
  return_to_elden: {
    npc: 'Elden',
    action: 'complete',
    label: '🔮 Return the Ancient Relic'
  }
}

const DEFAULT_CHOICES = {
  Garrick: [
    {
      icon: '💰',
      label: 'Ask about trade',
      text: 'Garrick, how has business been in Eldermere lately?'
    },
    {
      icon: '💬',
      label: 'Hear village rumors',
      text: 'Have you heard any interesting rumors around the village?'
    },
    {
      icon: '🤝',
      label: 'Get to know Garrick',
      text: 'How long have you been trading in Eldermere?'
    }
  ],

  Lyra: [
    {
      icon: '🌲',
      label: 'Ask about the forest',
      text: 'Lyra, what have you discovered during your forest patrols?'
    },
    {
      icon: '🏹',
      label: 'Discuss forest dangers',
      text: 'What dangers should I prepare for before exploring the forest?'
    },
    {
      icon: '🤝',
      label: 'Earn Lyra’s trust',
      text: 'What can I do to earn your trust and help protect Eldermere?'
    }
  ],

  Elden: [
    {
      icon: '📜',
      label: 'Study ancient history',
      text: 'Elden, tell me about the ancient history of Eldermere.'
    },
    {
      icon: '🔮',
      label: 'Discuss the Heart',
      text: 'What do you believe the Heart of the World really is?'
    },
    {
      icon: '🤝',
      label: 'Get to know Elden',
      text: 'What inspired you to study ancient magic and forgotten legends?'
    }
  ]
}

const DISCOVERY_CHOICES = {
  library_manuscripts: {
    icon: '📜',
    label: 'Discuss ancient manuscripts',
    text:
      'I studied the ancient manuscripts in the library and discovered references to protective wards and the Heart of the World. What do you think they mean?'
  },

  library_symbols: {
    icon: '🔮',
    label: 'Discuss spiral symbols',
    text:
      'I discovered that spiral symbols appear in ancient records of magical protections. Could they be connected to Eldermere?'
  },

  gate_pillar: {
    icon: '🪨',
    label: 'Discuss the Forest Gate',
    text:
      'I examined the eastern pillar at the Forest Gate and discovered ancient spiral carvings. Do you know what they represent?'
  },

  gate_tracks: {
    icon: '👣',
    label: 'Discuss strange tracks',
    text:
      'I discovered unusual tracks leading away from established forest paths. What could have made them?'
  },

  road_mill: {
    icon: '🏚️',
    label: 'Discuss the old mill',
    text:
      'I investigated the old mill and discovered signs that travelers were disturbed along the forest road.'
  },

  road_creek: {
    icon: '💧',
    label: 'Discuss creek evidence',
    text:
      'I found signs that heavy objects were dragged toward the creek. What do you think happened?'
  },

  shrine_altar: {
    icon: '🔮',
    label: 'Discuss the shrine altar',
    text:
      'I examined the ancient shrine altar and discovered a warm spiral carving. Could it be connected to the Heart of the World?'
  },

  shrine_walls: {
    icon: '📖',
    label: 'Discuss shrine inscriptions',
    text:
      'I discovered inscriptions describing ancient guardians who maintained magical protections. What do we know about them?'
  },

  square_observe: {
    icon: '🏘️',
    label: 'Discuss the village fountain',
    text:
      'I noticed an ancient spiral motif carved into the village fountain. Why would that symbol appear there?'
  },

  square_listen: {
    icon: '💬',
    label: 'Discuss village rumors',
    text:
      'I overheard villagers discussing unusual lights near the Whispering Forest. Have you heard similar stories?'
  },

  trading_records: {
    icon: '📒',
    label: 'Discuss merchant records',
    text:
      'I examined the merchant records and discovered that older forest delivery routes were abandoned. Do you know why?'
  },

  trading_supplies: {
    icon: '🧰',
    label: 'Discuss emergency supplies',
    text:
      'I noticed additional lanterns and emergency supplies at the Trading Post. Is the village preparing for something?'
  }
}

const ADVENTURE_TOPICS = {
  Garrick:
    'Garrick, do you have another unusual trading problem or village mystery I could investigate?',
  Lyra:
    'Lyra, have you found anything strange during your patrols that needs investigating?',
  Elden:
    'Elden, is there another ancient mystery in Eldermere that I could help investigate?'
}

async function readResponse(response) {
  const data = await response.json()

  if (!response.ok) {
    throw new Error(
      data.error || 'Request failed.'
    )
  }

  return data
}

function buildChoices({
  npc,
  quests,
  discoveries,
  messages
}) {
  const choices = []

  // =====================================
  // ACTIVE QUEST RESPONSES
  // =====================================

  const activeGenerated = quests.find(
    quest =>
      quest.origin === 'generated' &&
      quest.status === 'active'
  )

  if (activeGenerated) {
    const investigated =
      activeGenerated.objectives?.[1]?.completed

    if (
      investigated &&
      activeGenerated.evidence
    ) {
      choices.push({
        icon: '🔎',
        label: 'Report quest evidence',
        text:
          `${npc.name}, I investigated ` +
          `${activeGenerated.investigationLocation} ` +
          `and found this evidence: ` +
          `${activeGenerated.evidence} ` +
          'What do you think it means?',
        special: true
      })
    } else {
      choices.push({
        icon: '📋',
        label: 'Discuss current quest',
        text:
          `${npc.name}, what should I look for ` +
          `while investigating "${activeGenerated.title}"?`,
        special: true
      })
    }
  }

  const activeScripted = quests.find(
    quest =>
      quest.origin !== 'generated' &&
      quest.status === 'active'
  )

  if (activeScripted) {
    choices.push({
      icon: '📜',
      label: 'Ask about active quest',
      text:
        `${npc.name}, what should I do next ` +
        `for the quest "${activeScripted.title}"?`,
      special: true
    })
  }

  // =====================================
  // DISCOVERY RESPONSES
  // =====================================

  const discoveryOptions = [...discoveries]
    .reverse()
    .filter(key => DISCOVERY_CHOICES[key])
    .map(key => ({
      ...DISCOVERY_CHOICES[key],
      special: true
    }))

  for (const option of discoveryOptions) {
    if (choices.length >= 3) break

    choices.push(option)
  }

  // =====================================
  // FOLLOW-UP QUESTIONS
  // =====================================

  const lastNPCMessage = [...messages]
    .reverse()
    .find(message => message.role === 'assistant')

  if (lastNPCMessage?.content?.includes('?')) {
    const question = lastNPCMessage.content
      .split(/[.!?\n]/)
      .map(part => part.trim())
      .filter(Boolean)
      .slice(-1)[0]

    if (question && choices.length < 4) {
      choices.push({
        icon: '💭',
        label: 'Ask for clarification',
        text:
          `You mentioned "${question}". ` +
          'Could you explain what you mean?'
      })
    }
  }

  // =====================================
  // COMPLETED QUEST MEMORIES
  // =====================================

  const completedQuest = [...quests]
    .reverse()
    .find(quest => quest.status === 'completed')

  if (completedQuest && choices.length < 4) {
    choices.push({
      icon: '🏆',
      label: 'Remember past adventures',
      text:
        `${npc.name}, do you remember when ` +
        `I helped you complete "${completedQuest.title}"?`
    })
  }

  // =====================================
  // DEFAULT NPC RESPONSES
  // =====================================

  const defaults = DEFAULT_CHOICES[npc.name] || []

  for (const option of defaults) {
    if (choices.length >= 4) break

    choices.push(option)
  }

  return choices.slice(0, 4)
}

function NPCChat({
  npc,
  gameSaveId,
  questStep,
  onQuestAction,
  onClose
}) {
  const [messages, setMessages] = useState([])
  const [quests, setQuests] = useState([])
  const [discoveries, setDiscoveries] = useState([])

  const [input, setInput] = useState('')

  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [accepting, setAccepting] = useState(false)
  const [questActing, setQuestActing] = useState(false)

  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [aiUnavailable, setAiUnavailable] = useState(false)
  const [lastSource, setLastSource] = useState(null)

  const messagesEndRef = useRef(null)

  const mainQuestAction = npcActions[questStep]

  const canInteract =
    mainQuestAction?.npc === npc.name

  const busy =
    loading ||
    sending ||
    generating ||
    accepting ||
    questActing

  const choices = useMemo(
    () => buildChoices({
      npc,
      quests,
      discoveries,
      messages
    }),
    [npc, quests, discoveries, messages]
  )

  // =====================================
  // LOAD CONVERSATION
  // =====================================

  const loadConversation = async () => {
    const response = await fetch(
      `/api/conversations/${gameSaveId}/${npc._id}`
    )

    const data = await readResponse(response)

    setMessages(data.messages || [])
    setQuests(data.quests || [])

    if (data.aiStatus) {
      setAiUnavailable(
        !data.aiStatus.available
      )
    }

    return data
  }

  const loadDiscoveries = async () => {
    const response = await fetch(
      `/api/world/${gameSaveId}`
    )

    const data = await readResponse(response)

    setDiscoveries(data.discoveries || [])
  }

  useEffect(() => {
    let cancelled = false

    const initialize = async () => {
      setLoading(true)
      setError('')

      try {
        const [conversationResponse, worldResponse] =
          await Promise.all([
            fetch(
              `/api/conversations/${gameSaveId}/${npc._id}`
            ),
            fetch(`/api/world/${gameSaveId}`)
          ])

        const [conversation, world] =
          await Promise.all([
            readResponse(conversationResponse),
            readResponse(worldResponse)
          ])

        if (cancelled) return

        setMessages(conversation.messages || [])
        setQuests(conversation.quests || [])
        setDiscoveries(world.discoveries || [])

        setAiUnavailable(
          conversation.aiStatus
            ? !conversation.aiStatus.available
            : false
        )
      } catch (err) {
        if (!cancelled) {
          setError(err.message)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    initialize()

    return () => {
      cancelled = true
    }
  }, [gameSaveId, npc._id])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth'
    })
  }, [messages])

  // =====================================
  // SEND MESSAGE
  // =====================================

  const sendMessage = async text => {
    const message = text.trim()

    if (!message || busy) return

    setSending(true)
    setError('')
    setNotice('')

    try {
      const response = await fetch(
        `/api/conversations/${gameSaveId}/${npc._id}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            message
          })
        }
      )

      const data = await readResponse(response)

      setMessages(data.messages || [])
      setQuests(data.quests || [])

      setInput('')

      setLastSource(data.source)

      setAiUnavailable(
        data.aiUnavailable === true
      )

      if (
        data.discoveredQuest?.status === 'discovered'
      ) {
        setNotice(
          `Quest discovered: ${data.discoveredQuest.title}`
        )
      }
    } catch (err) {
      console.error(err)
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  const handleSubmit = event => {
    event.preventDefault()
    sendMessage(input)
  }

  // =====================================
  // GENERATE ADVENTURE
  // =====================================

  const generateAdventure = async () => {
    if (busy) return

    setGenerating(true)
    setError('')
    setNotice('')

    const topic =
      input.trim().slice(0, 350) ||
      ADVENTURE_TOPICS[npc.name] ||
      `Do you have another adventure for me, ${npc.name}?`

    try {
      const response = await fetch(
        `/api/generatedquests/${gameSaveId}/${npc._id}/propose`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ topic })
        }
      )

      const data = await readResponse(response)

      await loadConversation()

      setInput('')

      setNotice(
        data.reused
          ? `You already have an unfinished adventure: ${data.quest.title}`
          : `New AI adventure discovered: ${data.quest.title}`
      )
    } catch (err) {
      console.error(err)
      setError(err.message)
    } finally {
      setGenerating(false)
    }
  }

  // =====================================
  // ACCEPT QUEST
  // =====================================

  const acceptQuest = async quest => {
    if (busy) return

    setAccepting(true)
    setError('')
    setNotice('')

    const url =
      quest.origin === 'generated'
        ? `/api/generatedquests/${gameSaveId}/${quest.questKey}/accept`
        : `/api/conversations/${gameSaveId}/${npc._id}/quests/${quest.questKey}/accept`

    try {
      const response = await fetch(url, {
        method: 'POST'
      })

      const data = await readResponse(response)

      setQuests(current =>
        current.map(item =>
          item._id === data.quest._id
            ? data.quest
            : item
        )
      )

      setNotice(data.message)
    } catch (err) {
      setError(err.message)
    } finally {
      setAccepting(false)
    }
  }

  // =====================================
  // GENERATED QUEST ACTIONS
  // =====================================

  const performGeneratedAction = async (
    quest,
    action
  ) => {
    if (busy) return

    setQuestActing(true)
    setError('')
    setNotice('')

    try {
      const response = await fetch(
        `/api/generatedquests/${gameSaveId}/${quest.questKey}/${action}`,
        {
          method: 'POST'
        }
      )

      const data = await readResponse(response)

      setQuests(current =>
        current.map(item =>
          item._id === data.quest._id
            ? data.quest
            : item
        )
      )

      if (action === 'investigate') {
        setNotice(
          `Evidence discovered: ${data.evidence}`
        )
      } else {
        setNotice(
          `Quest completed! You earned ${data.quest.rewardTrust} trust with ${npc.name}.`
        )
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setQuestActing(false)
    }
  }

  // =====================================
  // RENDER
  // =====================================

  return (
    <div
      className="chat-overlay"
      onClick={onClose}
    >
      <div
        className="chat-window"
        role="dialog"
        aria-modal="true"
        aria-label={`Conversation with ${npc.name}`}
        onClick={event => event.stopPropagation()}
      >

        {/* NPC HEADER */}

        <div className="chat-header">
          <div
            className={`chat-avatar ${npc.name.toLowerCase()}`}
          >
            {npc.symbol}
          </div>

          <div className="chat-character">
            <h2>{npc.name}</h2>

            <p>
              {npc.title} • {npc.location}
            </p>
          </div>

          <button
            className="chat-close"
            onClick={onClose}
            aria-label="Close conversation"
          >
            ✕
          </button>
        </div>

        {/* AI STATUS */}

        {aiUnavailable && (
          <div
            className="dialogue-ai-status busy"
            role="status"
          >
            <span>⏳ AI Temporarily Busy</span>

            <span>
              Contextual dialogue is still available.
            </span>
          </div>
        )}

        {!aiUnavailable &&
          lastSource === 'qwen' && (
          <div className="dialogue-ai-status online">
            <span>✦ AI Conversation Active</span>
          </div>
        )}

        {/* MESSAGES */}

        <div className="chat-messages">
          {loading ? (
            <p className="chat-notice">
              Loading conversation...
            </p>
          ) : (
            <>
              {messages.length === 0 && (
                <div className="chat-introduction">
                  <span>{npc.symbol}</span>

                  <h3>{npc.name}</h3>

                  <p>{npc.description}</p>

                  <div className="chat-greeting">
                    "{npc.greeting}"
                  </div>
                </div>
              )}

              {messages.map((message, index) => (
                <div
                  key={index}
                  className={
                    message.role === 'user'
                      ? 'chat-message player-message'
                      : 'chat-message npc-message'
                  }
                >
                  <span className="message-author">
                    {message.role === 'user'
                      ? 'You'
                      : npc.name}
                  </span>

                  <p>{message.content}</p>
                </div>
              ))}

              {sending && (
                <p className="chat-notice">
                  {npc.name} is thinking...
                </p>
              )}

              {generating && (
                <p className="chat-notice">
                  ✨ {npc.name} is preparing an adventure...
                </p>
              )}

              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* FEEDBACK */}

        {notice && (
          <div
            className="sidequest-notice"
            role="status"
          >
            ✦ {notice}
          </div>
        )}

        {error && (
          <p
            className="chat-error"
            role="alert"
          >
            {error}
          </p>
        )}

        {/* QUESTS */}

        {quests.length > 0 && (
          <div className="sidequest-panel">
            {quests.map(quest => {
              const generated =
                quest.origin === 'generated'

              const investigated =
                quest.objectives?.[1]?.completed

              return (
                <div
                  key={quest._id}
                  className="sidequest-offer"
                >
                  <div className="sidequest-heading">
                    <span>
                      {generated
                        ? '✨ AI ADVENTURE'
                        : '✦ SIDE QUEST'}
                    </span>

                    <span className="sidequest-status">
                      {quest.status}
                    </span>
                  </div>

                  <h3>{quest.title}</h3>

                  <p>{quest.description}</p>

                  {generated && (
                    <p>
                      📍 {quest.investigationLocation}
                    </p>
                  )}

                  {quest.status === 'discovered' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => acceptQuest(quest)}
                    >
                      Accept Quest
                    </button>
                  )}

                  {quest.status !== 'discovered' && (
                    <div className="sidequest-objectives">
                      {quest.objectives.map(
                        (objective, index) => (
                          <div key={index}>
                            {objective.completed
                              ? '✓'
                              : '○'}
                            {' '}
                            {objective.description}
                          </div>
                        )
                      )}
                    </div>
                  )}

                  {generated &&
                    quest.status === 'active' &&
                    !investigated && (
                      <p className="dialogue-quest-hint">
                        Travel to {quest.investigationLocation}
                        {' '}to investigate.
                      </p>
                    )}

                  {generated &&
                    quest.status === 'active' &&
                    investigated && (
                      <div className="generated-evidence">
                        <strong>
                          🔎 Discovered Evidence
                        </strong>

                        <p>{quest.evidence}</p>

                        <p className="dialogue-hint">
                          Tell {npc.name} what you discovered.
                          Then complete the quest here or
                          from the village.
                        </p>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            performGeneratedAction(
                              quest,
                              'report'
                            )
                          }
                        >
                          📜 Complete Quest
                        </button>
                      </div>
                    )}
                </div>
              )
            })}
          </div>
        )}

        {/* DIALOGUE CHOICES */}

        {!loading && (
          <div className="dialogue-choice-panel">
            <div className="dialogue-choice-heading">
              <span>
                ✦ CHOOSE YOUR RESPONSE
              </span>

              <span>
                OR WRITE YOUR OWN
              </span>
            </div>

            <div className="dialogue-choice-grid">
              {choices.map((choice, index) => (
                <button
                  key={`${choice.label}-${index}`}
                  type="button"
                  className={
                    choice.special
                      ? 'dialogue-choice special'
                      : 'dialogue-choice'
                  }
                  disabled={busy}
                  onClick={() =>
                    sendMessage(choice.text)
                  }
                >
                  <span className="dialogue-choice-icon">
                    {choice.icon}
                  </span>

                  <span className="dialogue-choice-label">
                    {choice.label}
                  </span>

                  <span className="dialogue-choice-arrow">
                    →
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* QUEST ACTIONS */}

        <div className="dialogue-actions">
          <button
            type="button"
            className="dialogue-adventure-button"
            disabled={busy}
            onClick={generateAdventure}
          >
            {generating
              ? '✨ Creating Adventure...'
              : '✨ Request New AI Adventure'}
          </button>

          {canInteract && (
            <button
              type="button"
              className="dialogue-mainquest-button"
              disabled={busy}
              onClick={() =>
                onQuestAction(mainQuestAction.action)
              }
            >
              {mainQuestAction.label}
            </button>
          )}
        </div>

        {/* FREEFORM INPUT */}

        <form
          className="chat-input-area"
          onSubmit={event => {
            event.preventDefault()
            sendMessage(input)
          }}
        >
          <input
            type="text"
            placeholder="Or write your own response..."
            value={input}
            onChange={event =>
              setInput(event.target.value)
            }
            maxLength={1000}
            disabled={busy}
          />

          <button
            type="submit"
            disabled={!input.trim() || busy}
          >
            {sending ? '...' : 'Send ➤'}
          </button>
        </form>

      </div>
    </div>
  )
}

export default NPCChat