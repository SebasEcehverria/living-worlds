import { useEffect, useMemo, useRef, useState } from 'react'
import './NPCChat.css'
import './SideQuests.css'
import './DialogueChoices.css'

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

const npcDialogue = {
  Garrick: [
    {
      icon: '💬',
      label: 'Ask about rumors',
      text: 'Garrick, have you heard any interesting rumors around Eldermere?'
    },
    {
      icon: '🛒',
      label: 'Ask about the village',
      text: 'How has business been lately? Has anything unusual happened in the village?'
    },
    {
      icon: '🤝',
      label: 'Get to know Garrick',
      text: 'How long have you lived in Eldermere? Tell me about yourself.'
    }
  ],

  Lyra: [
    {
      icon: '🌲',
      label: 'Ask about the forest',
      text: 'Lyra, what have you discovered during your patrols of the Whispering Forest?'
    },
    {
      icon: '🏹',
      label: 'Ask about dangers',
      text: 'What dangers should I prepare for before exploring beyond Eldermere?'
    },
    {
      icon: '🤝',
      label: 'Earn her trust',
      text: 'I want to help protect Eldermere. What can I do to prove you can trust me?'
    }
  ],

  Elden: [
    {
      icon: '📜',
      label: 'Ask about ancient history',
      text: 'Elden, what can you tell me about the ancient history of Eldermere?'
    },
    {
      icon: '🔮',
      label: 'Ask about the Heart',
      text: 'What do you believe the Heart of the World really is?'
    },
    {
      icon: '🤝',
      label: 'Get to know Elden',
      text: 'How did you become interested in studying the ancient mysteries of this village?'
    }
  ]
}

const adventureTopics = {
  Garrick:
    'Garrick, do you have any unusual trading problems or village mysteries I could investigate?',
  Lyra:
    'Lyra, have you discovered anything strange during your patrols that needs investigating?',
  Elden:
    'Elden, is there another ancient mystery in Eldermere that I could help investigate?'
}

function createDialogueChoices(npc, quests) {
  const choices = []

  const activeGenerated = quests.find(
    quest =>
      quest.origin === 'generated' &&
      quest.status === 'active'
  )

  if (activeGenerated) {
    const investigated =
      activeGenerated.objectives?.[1]?.completed

    if (investigated && activeGenerated.evidence) {
      choices.push({
        icon: '🔎',
        label: 'Report discovered evidence',
        text:
          `${npc.name}, I investigated ` +
          `${activeGenerated.investigationLocation} ` +
          `and found this evidence: ${activeGenerated.evidence} ` +
          'What do you think it means?',
        special: true
      })
    } else {
      choices.push({
        icon: '📍',
        label: 'Discuss current quest',
        text:
          `${npc.name}, can you tell me more about ` +
          `the quest "${activeGenerated.title}"? ` +
          'What should I look for?',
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
      icon: '📋',
      label: 'Discuss active quest',
      text:
        `${npc.name}, let's discuss the quest ` +
        `"${activeScripted.title}". ` +
        'What should I do next?',
      special: true
    })
  }

  const completedQuest = [...quests]
    .reverse()
    .find(quest => quest.status === 'completed')

  if (completedQuest && choices.length < 3) {
    choices.push({
      icon: '🏆',
      label: 'Discuss past adventures',
      text:
        `${npc.name}, do you remember when I helped ` +
        `you complete "${completedQuest.title}"?`,
      special: true
    })
  }

  const defaults = npcDialogue[npc.name] || []

  for (const option of defaults) {
    if (choices.length >= 4) break

    choices.push(option)
  }

  return choices.slice(0, 4)
}

async function readResponse(response) {
  const data = await response.json()

  if (!response.ok) {
    throw new Error(
      data.error || 'Something went wrong.'
    )
  }

  return data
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
  const [input, setInput] = useState('')

  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [accepting, setAccepting] = useState(false)
  const [questActing, setQuestActing] = useState(false)

  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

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
    () => createDialogueChoices(npc, quests),
    [npc, quests]
  )

  const loadConversation = async () => {
    const response = await fetch(
      `/api/conversations/${gameSaveId}/${npc._id}`
    )

    const data = await readResponse(response)

    setMessages(data.messages || [])
    setQuests(data.quests || [])

    return data
  }

  // =====================================
  // LOAD CONVERSATION
  // =====================================

  useEffect(() => {
    let cancelled = false

    async function initialize() {
      setLoading(true)
      setError('')

      try {
        const response = await fetch(
          `/api/conversations/${gameSaveId}/${npc._id}`
        )

        const data = await readResponse(response)

        if (!cancelled) {
          setMessages(data.messages || [])
          setQuests(data.quests || [])
        }
      } catch (err) {
        if (!cancelled) setError(err.message)
      } finally {
        if (!cancelled) setLoading(false)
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
  // SEND PLAYER MESSAGE
  // =====================================

  const sendMessage = async (text) => {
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
          body: JSON.stringify({ message })
        }
      )

      const data = await readResponse(response)

      setMessages(data.messages || [])
      setQuests(data.quests || [])
      setInput('')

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
  // GENERATE AN ADVENTURE
  // =====================================

  const generateAdventure = async () => {
    if (busy) return

    setGenerating(true)
    setError('')
    setNotice('')

    const topic =
      input.trim().slice(0, 350) ||
      adventureTopics[npc.name] ||
      `Do you have a new adventure for me, ${npc.name}?`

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
      console.error(err)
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
        { method: 'POST' }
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
      console.error(err)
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

        {/* CHARACTER HEADER */}

        <div className="chat-header">
          <div
            className={`chat-avatar ${npc.name.toLowerCase()}`}
          >
            {npc.symbol}
          </div>

          <div className="chat-character">
            <h2>{npc.name}</h2>
            <p>{npc.title} • {npc.location}</p>
          </div>

          <button
            className="chat-close"
            onClick={onClose}
            aria-label="Close conversation"
          >
            ✕
          </button>
        </div>

        {/* CONVERSATION HISTORY */}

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
                  ✨ {npc.name} is creating an adventure...
                </p>
              )}

              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* NOTIFICATIONS */}

        {notice && (
          <div
            className="sidequest-notice"
            role="status"
          >
            ✦ {notice}
          </div>
        )}

        {error && (
          <p className="chat-error" role="alert">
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
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          performGeneratedAction(
                            quest,
                            'investigate'
                          )
                        }
                      >
                        🔍 Investigate Location
                      </button>
                    )}

                  {generated &&
                    quest.status === 'active' &&
                    investigated && (
                      <div className="generated-evidence">
                        <strong>
                          🔎 Discovered Evidence
                        </strong>

                        <p>{quest.evidence}</p>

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

                        <p className="dialogue-hint">
                          Tell {npc.name} what you discovered
                          before completing the quest.
                        </p>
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
              <span>✦ CHOOSE YOUR RESPONSE</span>
              <span>OR WRITE YOUR OWN</span>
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

        {/* GENERATE QUEST */}

        <div className="dialogue-actions">
          <button
            type="button"
            className="dialogue-adventure-button"
            disabled={busy}
            onClick={generateAdventure}
          >
            {generating
              ? '✨ Creating Adventure...'
              : '✨ Request a New AI Adventure'}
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
          onSubmit={handleSubmit}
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