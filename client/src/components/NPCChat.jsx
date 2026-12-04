import { apiFetch } from '../utils/api'
import { useEffect, useMemo, useRef, useState } from 'react'

import './NPCChat.css'
import './SideQuests.css'
import './DialogueChoices.css'
import './DialogueStatus.css'

const MAIN_ACTIONS = {
  meet_elden: {
    npc: 'Elden',
    action: 'start',
    label: 'Accept The Whispering Forest'
  },
  visit_garrick: {
    npc: 'Garrick',
    action: 'get_map',
    label: 'Receive the Old Forest Map'
  },
  visit_lyra: {
    npc: 'Lyra',
    action: 'ranger_clearance',
    label: 'Request access to the forest'
  },
  return_to_elden: {
    npc: 'Elden',
    action: 'complete',
    label: 'Return the Ancient Relic'
  }
}

const CHARACTER_DETAILS = {
  Garrick: {
    portrait: 'garrick.webp',
    color: '#c7a46c',
    activity: 'The merchant looks up from his ledger.',
    choices: [
      'How has business been in Eldermere lately?',
      'Have you heard any unusual rumors?',
      'What can you tell me about the forest trade routes?',
      'Is there anything I can do to help the village?'
    ],
    discoveries: [
      'trading_records',
      'trading_supplies',
      'road_mill',
      'road_creek',
      'square_listen'
    ]
  },

  Lyra: {
    portrait: 'lyra.webp',
    color: '#91bb92',
    activity: 'The ranger watches you with a thoughtful expression.',
    choices: [
      'Have you noticed anything unusual during your patrols?',
      'What should I know before entering the forest?',
      'How long have you protected Eldermere?',
      'What can I do to earn your trust?'
    ],
    discoveries: [
      'gate_tracks',
      'gate_pillar',
      'road_mill',
      'road_creek',
      'square_listen'
    ]
  },

  Elden: {
    portrait: 'elden.webp',
    color: '#aaa6d1',
    activity: 'The scholar sets aside his manuscripts.',
    choices: [
      'What do you believe the Heart of the World really is?',
      'Tell me about the ancient history of Eldermere.',
      'What inspired you to study ancient magic?',
      'Are there any mysteries we have yet to uncover?'
    ],
    discoveries: [
      'library_manuscripts',
      'library_symbols',
      'gate_pillar',
      'square_observe',
      'shrine_altar',
      'shrine_walls'
    ]
  }
}

const DISCOVERY_DIALOGUE = {
  square_listen:
    'I overheard rumors about unusual lights near the forest. Have you heard anything similar?',

  square_observe:
    'I noticed an ancient spiral carved into the village fountain. What could it mean?',

  trading_records:
    'I examined the trading records and noticed several abandoned delivery routes. What happened?',

  trading_supplies:
    'I noticed you have been preparing extra lanterns and emergency supplies. Are you expecting trouble?',

  library_manuscripts:
    'I studied the ancient manuscripts about protective wards and the Heart of the World. What do they tell us?',

  library_symbols:
    'I discovered spiral symbols in records of ancient magical protections. Could they be connected to Eldermere?',

  gate_pillar:
    'I examined the eastern pillar at the Forest Gate and found ancient spiral carvings. Do you recognize them?',

  gate_tracks:
    'I discovered unusual tracks leading away from the forest paths. What could have made them?',

  road_mill:
    'I investigated the old mill and found signs of disturbed travelers. What do you think happened?',

  road_creek:
    'I found signs that heavy objects were dragged toward the creek. Does that tell us anything?',

  shrine_altar:
    'I examined the shrine altar and found a warm spiral carving. Could it be connected to the Heart?',

  shrine_walls:
    'I read inscriptions describing ancient guardians. What do we know about them?'
}

function getTrustLabel(trust) {
  if (trust >= 85) return 'Trusted Companion'
  if (trust >= 70) return 'Trusted'
  if (trust >= 60) return 'Friendly'
  if (trust >= 40) return 'Neutral'
  if (trust >= 20) return 'Wary'
  return 'Distrustful'
}

async function readResponse(response) {
  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Request failed.')
  }

  return data
}

function buildChoices({
  npc,
  quests,
  discoveries,
  messages
}) {
  const character = CHARACTER_DETAILS[npc.name]
  const options = []

  const add = (text, special = false) => {
    if (!text || options.some(option => option.text === text)) {
      return
    }

    options.push({ text, special })
  }

  const activeQuest = quests.find(
    quest => quest.status === 'active'
  )

  const completedQuest = [...quests]
    .reverse()
    .find(quest => quest.status === 'completed')

  // Prioritize active quest objectives.

  if (activeQuest) {
    const investigated =
      activeQuest.objectives?.[1]?.completed

    if (investigated && activeQuest.evidence) {
      add(
        `${npc.name}, I investigated the area and found this evidence: ${activeQuest.evidence} What do you think it means?`,
        true
      )
    } else {
      add(
        `What should I look for while investigating "${activeQuest.title}"?`,
        true
      )
    }
  }

  // Remember completed adventures.

  if (completedQuest) {
    add(
      `Do you remember when I helped you complete "${completedQuest.title}"?`,
      true
    )
  }

  // Follow the NPC's most recent question.

  const lastReply = [...messages]
    .reverse()
    .find(message => message.role === 'assistant')

  if (lastReply?.content?.includes('?')) {
    add(
      'Could you explain that a little more?'
    )
  }

  // Only suggest discoveries relevant to this NPC.

  const relevantDiscoveries = [...discoveries]
    .reverse()
    .filter(key =>
      character?.discoveries.includes(key)
    )

  if (relevantDiscoveries.length > 0) {
    add(
      DISCOVERY_DIALOGUE[relevantDiscoveries[0]],
      true
    )
  }

  // Fill remaining choices with character-specific topics.

  for (const choice of character?.choices || []) {
    add(choice)
  }

  add('What else should I know about Eldermere?')
  add('Is there anything I can help you with?')

  // Avoid immediately repeating the player's latest response.

  const lastUserMessage = [...messages]
    .reverse()
    .find(message => message.role === 'user')

  return options
    .filter(option =>
      option.text !== lastUserMessage?.content
    )
    .slice(0, 4)
}

// Render simple emphasis without inserting raw HTML.

function DialogueText({ content }) {
  const parts = String(content || '').split(
    /(\*\*[^*]+\*\*|\*[^*]+\*)/g
  )

  return (
    <p className="rpg-dialogue-text">
      {parts.map((part, index) => {
        if (
          part.startsWith('**') &&
          part.endsWith('**')
        ) {
          return (
            <strong key={index}>
              {part.slice(2, -2)}
            </strong>
          )
        }

        if (
          part.startsWith('*') &&
          part.endsWith('*')
        ) {
          return (
            <em key={index}>
              {part.slice(1, -1)}
            </em>
          )
        }

        return (
          <span key={index}>{part}</span>
        )
      })}
    </p>
  )
}

function NPCChat({
  npc,
  gameSaveId,
  questStep,
  onQuestAction,
  onClose
}) {
  const character = CHARACTER_DETAILS[npc.name]

  const [messages, setMessages] = useState([])
  const [quests, setQuests] = useState([])
  const [discoveries, setDiscoveries] = useState([])
  const [relationship, setRelationship] = useState(null)

  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [questActing, setQuestActing] = useState(false)

  const [questsOpen, setQuestsOpen] = useState(false)
  const [portraitFailed, setPortraitFailed] = useState(false)

  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const [aiUnavailable, setAiUnavailable] = useState(false)
  const [lastSource, setLastSource] = useState(null)

  const messagesEndRef = useRef(null)

  const busy =
    loading ||
    sending ||
    generating ||
    questActing

  const trust = relationship?.trust

  const mainAction = MAIN_ACTIONS[questStep]

  const canPerformMainAction =
    mainAction?.npc === npc.name

  const portraitUrl =
    `${import.meta.env.BASE_URL}artwork/characters/${character?.portrait || ''}`

  const activeQuestCount = quests.filter(
    quest => quest.status !== 'completed'
  ).length

  const completedQuestCount = quests.filter(
    quest => quest.status === 'completed'
  ).length

  const unfinishedGeneratedQuest = quests.find(
    quest =>
      quest.origin === 'generated' &&
      ['active', 'discovered'].includes(quest.status)
  )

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
    const response = await apiFetch(`/api/conversations/${gameSaveId}/${npc._id}`
    )

    const data = await readResponse(response)

    setMessages(data.messages || [])
    setQuests(data.quests || [])

    if (data.aiStatus) {
      setAiUnavailable(!data.aiStatus.available)
    }
  }

  const loadRelationship = async () => {
    const response = await apiFetch(`/api/relationships/${gameSaveId}`
    )

    const data = await readResponse(response)

    const current = Array.isArray(data)
      ? data.find(item =>
          String(item.npcId) === String(npc._id)
        )
      : null

    setRelationship(current || null)
  }

  useEffect(() => {
    let cancelled = false

    async function initialize() {
      setLoading(true)
      setError('')
      setNotice('')
      setPortraitFailed(false)

      try {
        const responses = await Promise.all([
          apiFetch(`/api/conversations/${gameSaveId}/${npc._id}`
          ),
          apiFetch(`/api/world/${gameSaveId}`),
          apiFetch(`/api/relationships/${gameSaveId}`)
        ])

        const [conversation, world, relationships] =
          await Promise.all(
            responses.map(readResponse)
          )

        if (cancelled) return

        setMessages(conversation.messages || [])
        setQuests(conversation.quests || [])
        setDiscoveries(world.discoveries || [])

        const current = Array.isArray(relationships)
          ? relationships.find(item =>
              String(item.npcId) === String(npc._id)
            )
          : null

        setRelationship(current || null)

        setAiUnavailable(
          conversation.aiStatus?.available === false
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
      behavior: 'smooth',
      block: 'end'
    })
  }, [messages, sending, generating])

  useEffect(() => {
    const handleKey = event => {
      if (event.key === 'Escape' && !busy) {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKey)

    return () => {
      window.removeEventListener('keydown', handleKey)
    }
  }, [busy, onClose])

  // =====================================
  // SEND DIALOGUE
  // =====================================

  const sendMessage = async text => {
    const message = text.trim()

    if (!message || busy) return

    if (message.length > 1000) {
      setError('Your message is too long.')
      return
    }

    setSending(true)
    setNotice('')
    setError('')

    try {
      const response = await apiFetch(`/api/conversations/${gameSaveId}/${npc._id}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ message })
        }
      )

      const data = await readResponse(response)

      setMessages(data.messages || [])
      setQuests(data.quests || [])
      setInput('')

      setLastSource(data.source)

      setAiUnavailable(
        data.aiUnavailable === true ||
        data.source === 'fallback'
      )

      if (data.discoveredQuest) {
        setNotice(
          `New quest discovered: ${data.discoveredQuest.title}`
        )

        setQuestsOpen(true)
      }

    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  // =====================================
  // GENERATE AI ADVENTURE
  // =====================================

  const generateAdventure = async () => {
    if (busy) return

    if (unfinishedGeneratedQuest) {
      setQuestsOpen(true)

      setNotice(
        `You already have an unfinished adventure: ${unfinishedGeneratedQuest.title}`
      )

      return
    }

    setGenerating(true)
    setNotice('')
    setError('')

    const topic =
      input.trim().slice(0, 350) ||
      `${npc.name}, do you have another adventure or mystery I could investigate?`

    try {
      const response = await apiFetch(`/api/generatedquests/${gameSaveId}/${npc._id}/propose`,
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
      setQuestsOpen(true)

      setNotice(
        data.reused
          ? `Unfinished adventure: ${data.quest.title}`
          : `New adventure discovered: ${data.quest.title}`
      )

    } catch (err) {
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

    setQuestActing(true)
    setError('')
    setNotice('')

    const url =
      quest.origin === 'generated'
        ? `/api/generatedquests/${gameSaveId}/${quest.questKey}/accept`
        : `/api/conversations/${gameSaveId}/${npc._id}/quests/${quest.questKey}/accept`

    try {
      const response = await apiFetch(url, {
        method: 'POST'
      })

      const data = await readResponse(response)

      await loadConversation()

      setNotice(
        data.message || `Quest accepted: ${quest.title}`
      )

    } catch (err) {
      setError(err.message)
    } finally {
      setQuestActing(false)
    }
  }

  // =====================================
  // REPORT GENERATED QUEST
  // =====================================

  const reportQuest = async quest => {
    if (busy) return

    setQuestActing(true)
    setError('')
    setNotice('')

    try {
      const response = await apiFetch(`/api/generatedquests/${gameSaveId}/${quest.questKey}/report`,
        {
          method: 'POST'
        }
      )

      const data = await readResponse(response)

      await loadConversation()
      await loadRelationship()

      setNotice(
        data.message || `Quest completed: ${quest.title}`
      )

    } catch (err) {
      setError(err.message)
    } finally {
      setQuestActing(false)
    }
  }

  const performMainAction = async () => {
    if (busy || !canPerformMainAction) return

    setQuestActing(true)

    try {
      await onQuestAction(mainAction.action)
    } catch (err) {
      setError(err.message)
    } finally {
      setQuestActing(false)
    }
  }

  // =====================================
  // INTERFACE
  // =====================================

  return (
    <div
      className="rpg-chat-overlay"
      onClick={() => {
        if (!busy) onClose()
      }}
    >
      <section
        className="rpg-chat-window"
        role="dialog"
        aria-modal="true"
        aria-label={`Conversation with ${npc.name}`}
        onClick={event => event.stopPropagation()}
        style={{
          '--character-color':
            character?.color || '#d8b76b'
        }}
      >

        {/* CHARACTER PANEL */}

        <aside className="rpg-character-panel">

          <div className="rpg-character-location">
            ELDERMERE / {npc.location}
          </div>

          <div className="rpg-character-portrait">

            {character?.portrait && !portraitFailed ? (
              <img
                src={portraitUrl}
                alt={`Portrait of ${npc.name}`}
                onError={() => setPortraitFailed(true)}
              />
            ) : (
              <span>{npc.symbol}</span>
            )}

            <div className="rpg-portrait-shading" />

          </div>

          <div className="rpg-character-identity">
            <h2>{npc.name}</h2>
            <p>{npc.title}</p>
          </div>

          {typeof trust === 'number' && (
            <div className="rpg-relationship">
              <div className="rpg-trust-heading">
                <span>{getTrustLabel(trust)}</span>
                <span>{trust}/100</span>
              </div>

              <div
                className="rpg-trust-track"
                role="progressbar"
                aria-label="Character trust"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={trust}
              >
                <div
                  style={{
                    width: `${Math.max(0, Math.min(100, trust))}%`
                  }}
                />
              </div>
            </div>
          )}

          <p className="rpg-character-description">
            {npc.description}
          </p>

          <div className="rpg-character-footer">
            <span>✦</span>
            <p>
              Your actions shape the way
              Eldermere remembers you.
            </p>
          </div>

        </aside>

        {/* MAIN CONVERSATION */}

        <div className="rpg-conversation">

          <header className="rpg-dialogue-header">

            <div>
              <small>CHARACTER ENCOUNTER</small>
              <h3>Speaking with {npc.name}</h3>
            </div>

            <div className="rpg-header-actions">

              <button
                type="button"
                className="rpg-journal-toggle"
                aria-expanded={questsOpen}
                onClick={() =>
                  setQuestsOpen(current => !current)
                }
              >
                Journal
                <span>
                  {activeQuestCount}
                </span>
              </button>

              <button
                type="button"
                className="rpg-close"
                disabled={busy}
                onClick={onClose}
                aria-label="Leave conversation"
              >
                ✕
              </button>

            </div>

          </header>

          {/* AI AVAILABILITY */}

          {aiUnavailable && (
            <div
              className="rpg-ai-status"
              role="status"
            >
              <span className="rpg-status-dot busy" />
              AI temporarily unavailable · Local dialogue active
            </div>
          )}

          {!aiUnavailable && lastSource === 'qwen' && (
            <div className="rpg-ai-status">
              <span className="rpg-status-dot" />
              AI dialogue active
            </div>
          )}

          {/* SCROLLING CONVERSATION */}

          <div
            className="rpg-message-history"
            role="log"
            aria-live="polite"
          >

            {loading ? (
              <div className="rpg-empty-dialogue">
                Loading conversation...
              </div>
            ) : (
              <>

                {messages.length === 0 && (
                  <div className="rpg-introduction">

                    <span className="rpg-intro-emblem">
                      ✦
                    </span>

                    <p className="rpg-stage-direction">
                      {character?.activity}
                    </p>

                    <h3>{npc.name}</h3>

                    <DialogueText
                      content={npc.greeting}
                    />

                  </div>
                )}

                {messages.map((message, index) => (
                  <article
                    key={index}
                    className={[
                      'rpg-message',
                      message.role === 'user'
                        ? 'player'
                        : 'character'
                    ].join(' ')}
                  >

                    <div className="rpg-message-author">
                      {message.role === 'user'
                        ? 'YOU'
                        : npc.name.toUpperCase()}
                    </div>

                    <DialogueText
                      content={message.content}
                    />

                  </article>
                ))}

                {sending && (
                  <div className="rpg-thinking">
                    <span />
                    <span />
                    <span />

                    <p>
                      {npc.name} considers your words...
                    </p>
                  </div>
                )}

                {generating && (
                  <div className="rpg-thinking">
                    <span />
                    <span />
                    <span />

                    <p>
                      {npc.name} is preparing a new adventure...
                    </p>
                  </div>
                )}

                <div ref={messagesEndRef} />

              </>
            )}

          </div>

          {/* QUEST NOTIFICATIONS */}

          {notice && (
            <div className="rpg-notice" role="status">
              <span>✦ {notice}</span>

              <button
                type="button"
                onClick={() => setNotice('')}
                aria-label="Dismiss notification"
              >
                ✕
              </button>
            </div>
          )}

          {error && (
            <div className="rpg-error" role="alert">
              <span>{error}</span>

              <button
                type="button"
                onClick={() => setError('')}
                aria-label="Dismiss error"
              >
                ✕
              </button>
            </div>
          )}

          {/* RESPONSE OPTIONS */}

          {!loading && (
            <div className="rpg-response-panel">

              <div className="rpg-response-heading">
                <span>HOW DO YOU RESPOND?</span>
                <small>Select or speak freely</small>
              </div>

              <div className="rpg-choice-grid">
                {choices.map((choice, index) => (
                  <button
                    key={choice.text}
                    type="button"
                    disabled={busy}
                    className={[
                      'rpg-choice',
                      choice.special ? 'special' : ''
                    ].join(' ')}
                    onClick={() =>
                      sendMessage(choice.text)
                    }
                  >
                    <span className="rpg-choice-number">
                      {index + 1}
                    </span>

                    <span className="rpg-choice-text">
                      {choice.text}
                    </span>

                    <span className="rpg-choice-arrow">
                      ›
                    </span>

                  </button>
                ))}
              </div>

              {/* QUEST ACTIONS */}

              <div className="rpg-action-row">

                <button
                  type="button"
                  className="rpg-adventure-button"
                  disabled={busy}
                  onClick={generateAdventure}
                >
                  {generating
                    ? 'Preparing adventure...'
                    : unfinishedGeneratedQuest
                    ? 'View Current Adventure'
                    : '✦ Ask for an Adventure'}
                </button>

                {canPerformMainAction && (
                  <button
                    type="button"
                    className="rpg-mainquest-button"
                    disabled={busy}
                    onClick={performMainAction}
                  >
                    {mainAction.label}
                  </button>
                )}

              </div>

            </div>
          )}

          {/* CUSTOM RESPONSE */}

          <form
            className="rpg-input-area"
            onSubmit={event => {
              event.preventDefault()
              sendMessage(input)
            }}
          >
            <input
              type="text"
              value={input}
              onChange={event =>
                setInput(event.target.value)
              }
              placeholder={`Speak to ${npc.name} in your own words...`}
              aria-label="Your response"
              maxLength={1000}
              disabled={busy}
            />

            <button
              type="submit"
              disabled={busy || !input.trim()}
            >
              {sending ? '...' : 'Speak →'}
            </button>

          </form>

          {/* COLLAPSIBLE QUEST DRAWER */}

          {questsOpen && (
            <div
              className="rpg-quest-drawer"
              aria-label="Character quests"
            >

              <header className="rpg-drawer-header">
                <div>
                  <small>ADVENTURER'S JOURNAL</small>
                  <h3>{npc.name}'s Quests</h3>
                </div>

                <button
                  type="button"
                  onClick={() => setQuestsOpen(false)}
                  aria-label="Close quest drawer"
                >
                  ✕
                </button>
              </header>

              <div className="rpg-drawer-summary">
                {activeQuestCount} unfinished ·
                {' '}{completedQuestCount} completed
              </div>

              <div className="rpg-drawer-content">

                {quests.length === 0 && (
                  <p className="rpg-drawer-empty">
                    No adventures discovered with
                    {' '}{npc.name} yet.
                  </p>
                )}

                {[...quests]
                  .sort(
                    (a, b) =>
                      Number(a.status === 'completed') -
                      Number(b.status === 'completed')
                  )
                  .map(quest => {
                    const generated =
                      quest.origin === 'generated'

                    const investigated =
                      quest.objectives?.[1]?.completed

                    return (
                      <details
                        key={`${quest._id}-${quest.status}`}
                        className={`rpg-quest-card ${quest.status}`}
                        open={
                          quest.status !== 'completed'
                            ? true
                            : undefined
                        }
                      >

                        <summary>
                          <div>
                            <small>
                              {generated
                                ? 'AI ADVENTURE'
                                : 'SIDE QUEST'}
                            </small>

                            <h4>{quest.title}</h4>
                          </div>

                          <span className="rpg-quest-status">
                            {quest.status}
                          </span>
                        </summary>

                        <div className="rpg-quest-details">

                          <p>{quest.description}</p>

                          {generated && (
                            <p className="rpg-quest-location">
                              Location:
                              {' '}{quest.investigationLocation}
                            </p>
                          )}

                          {quest.objectives?.map(
                            (objective, index) => (
                              <div
                                key={index}
                                className={[
                                  'rpg-quest-objective',
                                  objective.completed
                                    ? 'complete'
                                    : ''
                                ].join(' ')}
                              >
                                <span>
                                  {objective.completed
                                    ? '✓'
                                    : '○'}
                                </span>

                                <span>
                                  {objective.description}
                                </span>
                              </div>
                            )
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

                          {generated &&
                            quest.status === 'active' &&
                            !investigated && (
                              <p className="rpg-quest-hint">
                                Travel to
                                {' '}{quest.investigationLocation}
                                {' '}to investigate.
                              </p>
                            )}

                          {generated &&
                            quest.status === 'active' &&
                            investigated && (
                              <div className="rpg-evidence">

                                <strong>Discovered Evidence</strong>

                                <p>{quest.evidence}</p>

                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setQuestsOpen(false)

                                    sendMessage(
                                      `${npc.name}, I discovered this evidence: ${quest.evidence} What do you think it means?`
                                    )
                                  }}
                                >
                                  Discuss Evidence
                                </button>

                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    reportQuest(quest)
                                  }
                                >
                                  Complete Quest
                                </button>

                              </div>
                            )}

                        </div>

                      </details>
                    )
                  })}

              </div>

            </div>
          )}

        </div>

      </section>
    </div>
  )
}

export default NPCChat