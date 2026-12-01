import { useEffect, useRef, useState } from 'react'
import './NPCChat.css'
import './SideQuests.css'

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

const suggestedTopics = {
  Garrick:
    'Do you have any mysterious trading problems or unusual rumors I could investigate?',
  Lyra:
    'Have you discovered anything strange in the forest that needs investigating?',
  Elden:
    'Is there another ancient mystery in Eldermere that I could help you investigate?'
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
  const [accepting, setAccepting] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [questActing, setQuestActing] = useState(false)

  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const messagesEndRef = useRef(null)

  const npcClass = npc.name.toLowerCase()

  const mainQuestAction = npcActions[questStep]

  const canInteract =
    mainQuestAction?.npc === npc.name

  const busy =
    loading ||
    sending ||
    accepting ||
    generating ||
    questActing

  // =====================================
  // LOAD CONVERSATION AND QUESTS
  // =====================================

  const loadConversation = async () => {
    const response = await fetch(
      `/api/conversations/${gameSaveId}/${npc._id}`
    )

    if (!response.ok) {
      throw new Error(
        'Failed to load conversation.'
      )
    }

    const data = await response.json()

    setMessages(data.messages || [])
    setQuests(data.quests || [])

    return data
  }

  useEffect(() => {
    let cancelled = false

    const initialize = async () => {
      setLoading(true)
      setError('')

      try {
        const response = await fetch(
          `/api/conversations/${gameSaveId}/${npc._id}`
        )

        if (!response.ok) {
          throw new Error(
            'Failed to load conversation.'
          )
        }

        const data = await response.json()

        if (!cancelled) {
          setMessages(data.messages || [])
          setQuests(data.quests || [])
        }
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
  // SEND MESSAGE TO NPC
  // =====================================

  const sendMessage = async (event) => {
    event.preventDefault()

    const text = input.trim()

    if (!text || busy) {
      return
    }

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
            message: text
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Message failed.'
        )
      }

      setMessages(data.messages || [])
      setQuests(data.quests || [])
      setInput('')

      if (
        data.discoveredQuest &&
        data.discoveredQuest.status === 'discovered'
      ) {
        setNotice(
          `New quest discovered: ${data.discoveredQuest.title}`
        )
      }
    } catch (err) {
      console.error(err)
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  // =====================================
  // GENERATE AN AI SIDE QUEST
  // =====================================

  const generateAdventure = async () => {
    if (busy) {
      return
    }

    const topic =
      input.trim() ||
      suggestedTopics[npc.name] ||
      `Do you have an adventure I could help you with, ${npc.name}?`

    setGenerating(true)
    setError('')
    setNotice('')

    try {
      const response = await fetch(
        `/api/generatedquests/${gameSaveId}/${npc._id}/propose`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            topic
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error ||
          'Could not generate an adventure.'
        )
      }

      await loadConversation()

      setInput('')

      if (data.reused) {
        setNotice(
          `${npc.name} already has an unfinished adventure for you: ${data.quest.title}`
        )
      } else {
        setNotice(
          `New AI adventure discovered: ${data.quest.title}!`
        )
      }
    } catch (err) {
      console.error(err)
      setError(err.message)
    } finally {
      setGenerating(false)
    }
  }

  // =====================================
  // ACCEPT SIDE QUEST
  // =====================================

  const acceptQuest = async (quest) => {
    if (busy) {
      return
    }

    setAccepting(true)
    setError('')
    setNotice('')

    try {
      const isGenerated =
        quest.origin === 'generated'

      const url = isGenerated
        ? `/api/generatedquests/${gameSaveId}/${quest.questKey}/accept`
        : `/api/conversations/${gameSaveId}/${npc._id}/quests/${quest.questKey}/accept`

      const response = await fetch(url, {
        method: 'POST'
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Could not accept quest.'
        )
      }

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
    if (busy) {
      return
    }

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

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Quest action failed.'
        )
      }

      setQuests(current =>
        current.map(item =>
          item._id === data.quest._id
            ? data.quest
            : item
        )
      )

      setNotice(data.message)

      if (action === 'investigate') {
        setNotice(
          `Evidence discovered! ${data.evidence}`
        )
      }

      if (action === 'report') {
        await loadConversation()
        setNotice(
          `Quest completed: ${data.quest.title}! You earned ${data.quest.rewardTrust} trust with ${npc.name}.`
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
          <div className={`chat-avatar ${npcClass}`}>
            {npc.symbol}
          </div>

          <div className="chat-character">
            <h2>{npc.name}</h2>

            <p>
              {npc.title} • {npc.location}
            </p>
          </div>

          <button
            type="button"
            className="chat-close"
            onClick={onClose}
            aria-label="Close conversation"
          >
            ✕
          </button>
        </div>

        {/* CONVERSATION */}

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
                  ✨ {npc.name} is preparing a new adventure...
                  This may take a minute.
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
          <p
            className="chat-error"
            role="alert"
          >
            {error}
          </p>
        )}

        {/* SIDE QUESTS */}

        {quests.length > 0 && (
          <div className="sidequest-panel">
            {quests.map(quest => {
              const isGenerated =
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
                      {isGenerated
                        ? '✨ AI ADVENTURE'
                        : '✦ SIDE QUEST'}
                    </span>

                    <span className="sidequest-status">
                      {quest.status}
                    </span>
                  </div>

                  <h3>{quest.title}</h3>

                  <p>{quest.description}</p>

                  {isGenerated && (
                    <p>
                      📍 Location: {quest.investigationLocation}
                    </p>
                  )}

                  {/* ACCEPT */}

                  {quest.status === 'discovered' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => acceptQuest(quest)}
                    >
                      {accepting
                        ? 'Accepting...'
                        : 'Accept Quest'}
                    </button>
                  )}

                  {/* OBJECTIVES */}

                  {(quest.status === 'active' ||
                    quest.status === 'completed') && (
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

                  {/* GENERATED QUEST INVESTIGATION */}

                  {isGenerated &&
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
                        🔍 Investigate {quest.investigationLocation}
                      </button>
                    )}

                  {/* GENERATED QUEST REPORT */}

                  {isGenerated &&
                    quest.status === 'active' &&
                    investigated && (
                      <div>
                        <p>
                          <strong>🔎 Discovered Evidence</strong>
                        </p>

                        <p>{quest.evidence}</p>

                        <p>
                          Tell {npc.name} what you discovered
                          using the conversation box below.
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
                          📜 Report Findings
                        </button>
                      </div>
                    )}

                  {/* COMPLETED QUEST */}

                  {quest.status === 'completed' && (
                    <p>
                      ✓ Adventure completed!
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* AI QUEST GENERATION */}

        <div className="quest-chat-action">
          <button
            type="button"
            disabled={busy}
            onClick={generateAdventure}
          >
            {generating
              ? '✨ Creating Adventure...'
              : '✨ Ask for a New Adventure'}
          </button>
        </div>

        {/* MAIN QUEST */}

        {canInteract && (
          <div className="quest-chat-action">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onQuestAction(mainQuestAction.action)
              }
            >
              {mainQuestAction.label}
            </button>
          </div>
        )}

        {/* PLAYER INPUT */}

        <form
          className="chat-input-area"
          onSubmit={sendMessage}
        >
          <input
            type="text"
            placeholder={`Speak to ${npc.name}...`}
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