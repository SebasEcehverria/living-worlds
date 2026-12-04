import { apiFetch } from '../utils/api'
import { useEffect, useState } from 'react'

import NPCChat from '../components/NPCChat'
import RelationshipPanel from '../components/RelationshipPanel'
import LivingAtmosphere from '../components/LivingAtmosphere'

import './Village.css'
import './Quest.css'
import './SideQuestWorld.css'
import './WorldExploration.css'
import './CinematicVillage.css'

const LOCATIONS = [
  {
    id: 'Village Square',
    icon: '🏘️',
    short: 'The Square'
  },
  {
    id: 'Trading Post',
    icon: '⚒️',
    short: 'Trading Post'
  },
  {
    id: 'Ancient Library',
    icon: '📜',
    short: 'The Library'
  },
  {
    id: 'Forest Gate',
    icon: '🏹',
    short: 'Forest Gate'
  },
  {
    id: 'Forest Road',
    icon: '🌲',
    short: 'Forest Road'
  },
  {
    id: 'Abandoned Shrine',
    icon: '🔮',
    short: 'The Shrine'
  }
]

const QUEST_STEPS = [
  'meet_elden',
  'visit_garrick',
  'visit_lyra',
  'explore_shrine',
  'return_to_elden',
  'completed'
]

const MAIN_OBJECTIVES = {
  meet_elden:
    'Speak with Elden at the Ancient Library.',
  visit_garrick:
    'Visit Garrick to obtain the Old Forest Map.',
  visit_lyra:
    'Show Lyra the map at the Forest Gate.',
  explore_shrine:
    'Find the Ancient Relic at the abandoned shrine.',
  return_to_elden:
    'Return the Ancient Relic to Elden.',
  completed:
    'The Whispering Forest has been completed.'
}

const JOURNAL_TABS = [
  { id: 'quests', icon: '📜', label: 'Quests' },
  { id: 'inventory', icon: '🎒', label: 'Inventory' },
  { id: 'discoveries', icon: '🔎', label: 'Discoveries' },
  { id: 'relationships', icon: '🤝', label: 'Relationships' }
]

async function readResponse(response) {
  const data = await response.json()

  if (!response.ok) {
    throw new Error(
      data.error || 'Something went wrong.'
    )
  }

  return data
}

function resolveQuestStep(save, inventory) {
  if (save.questStep) return save.questStep

  if (save.questStatus === 'completed') {
    return 'completed'
  }

  if (save.questStatus === 'active') {
    const hasMap = inventory.some(
      item => item.name === 'Old Forest Map'
    )

    return hasMap ? 'visit_lyra' : 'visit_garrick'
  }

  return 'meet_elden'
}

function Village({
  gameSave,
  onReturnToMenu
}) {
  const saveId = gameSave._id

  const [save, setSave] = useState(gameSave)
  const [npcs, setNpcs] = useState([])
  const [inventory, setInventory] = useState([])
  const [sideQuests, setSideQuests] = useState([])

  const [world, setWorld] = useState(null)

  const [location, setLocation] = useState(
    gameSave.location === 'village'
      ? 'Village Square'
      : gameSave.location || 'Village Square'
  )

  const [selectedNPC, setSelectedNPC] = useState(null)

  const [journalOpen, setJournalOpen] = useState(false)
  const [journalTab, setJournalTab] = useState('quests')

  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)

  const [notification, setNotification] = useState('')
  const [error, setError] = useState('')

  const [
    relationshipRefreshKey,
    setRelationshipRefreshKey
  ] = useState(0)

  const questStep = resolveQuestStep(
    save,
    inventory
  )

  const discoveries = world?.discoveries || []
  const events = world?.events || []

  const currentLocation = LOCATIONS.find(
    place => place.id === location
  ) || LOCATIONS[0]

  const locationNPCs = npcs.filter(
    npc => npc.location === location
  )

  const activeGeneratedQuests = sideQuests.filter(
    quest =>
      quest.origin === 'generated' &&
      quest.status === 'active'
  )

  const locationQuests = activeGeneratedQuests.filter(
    quest =>
      quest.investigationLocation === location
  )

  const readyToReport = activeGeneratedQuests.filter(
    quest => {
      const npc = npcs.find(
        character => character._id === quest.npcId
      )

      return (
        quest.objectives?.[1]?.completed &&
        npc?.location === location
      )
    }
  )

  const shipmentQuest = sideQuests.find(
    quest => quest.questKey === 'missing_shipment'
  )

  const shipmentActive =
    shipmentQuest?.status === 'active'

  const shipmentInvestigated =
    shipmentQuest?.objectives?.[1]?.completed === true

  const activeQuestCount = sideQuests.filter(
    quest => quest.status === 'active'
  ).length

  // =====================================
  // LOAD GAME
  // =====================================

  const loadGame = async () => {
    const urls = [
      '/api/npcs',
      `/api/saves/${saveId}`,
      `/api/saves/${saveId}/inventory`,
      `/api/sidequests/${saveId}`,
      `/api/world/${saveId}`
    ]

    const responses = await Promise.all(
      urls.map(url => apiFetch(url))
    )

    const results = await Promise.all(
      responses.map(readResponse)
    )

    setNpcs(results[0])
    setSave(results[1])
    setInventory(results[2].inventory || [])
    setSideQuests(results[3])

    setWorld(results[4])
    setLocation(results[4].location)
  }

  useEffect(() => {
    let cancelled = false

    async function initialize() {
      setLoading(true)

      try {
        const urls = [
          '/api/npcs',
          `/api/saves/${saveId}`,
          `/api/saves/${saveId}/inventory`,
          `/api/sidequests/${saveId}`,
          `/api/world/${saveId}`
        ]

        const responses = await Promise.all(
          urls.map(url => apiFetch(url))
        )

        const results = await Promise.all(
          responses.map(readResponse)
        )

        if (cancelled) return

        setNpcs(results[0])
        setSave(results[1])
        setInventory(results[2].inventory || [])
        setSideQuests(results[3])
        setWorld(results[4])
        setLocation(results[4].location)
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
  }, [saveId])

  // Close journal using Escape.
  useEffect(() => {
    if (!journalOpen) return

    const handleKey = event => {
      if (event.key === 'Escape') {
        setJournalOpen(false)
      }
    }

    window.addEventListener('keydown', handleKey)

    return () => {
      window.removeEventListener(
        'keydown',
        handleKey
      )
    }
  }, [journalOpen])

  // =====================================
  // TRAVEL
  // =====================================

  const travelTo = async destination => {
    if (acting || destination === location) return

    setActing(true)
    setNotification('')
    setError('')

    try {
      const response = await apiFetch(`/api/world/${saveId}/travel`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            location: destination
          })
        }
      )

      const data = await readResponse(response)

      await loadGame()

      setSelectedNPC(null)
      setNotification(data.message)
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  // =====================================
  // ENVIRONMENTAL DISCOVERIES
  // =====================================

  const investigateEvent = async event => {
    if (acting || event.completed) return

    setActing(true)
    setNotification('')
    setError('')

    try {
      const response = await apiFetch(`/api/world/${saveId}/discover`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            eventKey: event.key
          })
        }
      )

      const data = await readResponse(response)

      await loadGame()

      setRelationshipRefreshKey(
        current => current + 1
      )

      setNotification(
        `${data.title}: ${data.discovery}`
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  // =====================================
  // MAIN QUEST
  // =====================================

  const performQuestAction = async action => {
    if (acting) return

    setActing(true)
    setError('')
    setNotification('')

    try {
      const response = await apiFetch(`/api/saves/${saveId}/quest/action`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ action })
        }
      )

      const data = await readResponse(response)

      setSelectedNPC(null)

      await loadGame()

      setNotification(data.message)
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  // =====================================
  // SCRIPTED SIDE QUEST
  // =====================================

  const performSideQuestAction = async action => {
    if (acting) return

    setActing(true)
    setError('')
    setNotification('')

    try {
      const response = await apiFetch(`/api/sidequests/${saveId}/missing_shipment/${action}`,
        {
          method: 'POST'
        }
      )

      const data = await readResponse(response)

      await loadGame()

      setRelationshipRefreshKey(
        current => current + 1
      )

      setNotification(data.message)
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  // =====================================
  // GENERATED SIDE QUESTS
  // =====================================

  const performGeneratedAction = async (
    quest,
    action
  ) => {
    if (acting) return

    if (
      action === 'investigate' &&
      quest.investigationLocation !== location
    ) {
      setError(
        `Travel to ${quest.investigationLocation} first.`
      )
      return
    }

    setActing(true)
    setError('')
    setNotification('')

    try {
      const response = await apiFetch(`/api/generatedquests/${saveId}/${quest.questKey}/${action}`,
        {
          method: 'POST'
        }
      )

      const data = await readResponse(response)

      await loadGame()

      setRelationshipRefreshKey(
        current => current + 1
      )

      setNotification(
        action === 'investigate'
          ? `Evidence discovered: ${data.evidence}`
          : `Quest completed: ${data.quest.title}!`
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  // =====================================
  // NPC CONVERSATIONS
  // =====================================

  const closeConversation = async () => {
    setSelectedNPC(null)

    setRelationshipRefreshKey(
      current => current + 1
    )

    try {
      await loadGame()
    } catch (err) {
      setError(err.message)
    }
  }

  // =====================================
  // JOURNAL
  // =====================================

  const openJournal = (tab = 'quests') => {
    setJournalTab(tab)
    setJournalOpen(true)
  }

  // =====================================
  // RENDER
  // =====================================

  return (
    <div className="cinematic-game">

      {/* COMPACT GAME HEADER */}

      <header className="cinematic-topbar">
        <div className="cinematic-brand">
          <span className="cinematic-brand-mark">
            ✦
          </span>

          <div>
            <strong>Living Worlds</strong>
            <small>The Talking Village</small>
          </div>
        </div>

        <div className="cinematic-player-status">
          <span>⚔ {save.playerName}</span>
          <span className="cinematic-status-divider">
            /
          </span>
          <span>📍 {location}</span>
        </div>

        <div className="cinematic-header-actions">
          <button
            type="button"
            className="cinematic-journal-button"
            onClick={() => openJournal('quests')}
          >
            📜 Journal
            {activeQuestCount > 0 && (
              <span className="cinematic-count">
                {activeQuestCount}
              </span>
            )}
          </button>

          <button
            type="button"
            className="cinematic-menu-button"
            onClick={onReturnToMenu}
          >
            ← Menu
          </button>
        </div>
      </header>

      {/* FEEDBACK */}

      {notification && (
        <div
          className="cinematic-notice"
          role="status"
        >
          <span>✦ {notification}</span>

          <button
            type="button"
            onClick={() => setNotification('')}
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      )}

      {error && (
        <div
          className="cinematic-error"
          role="alert"
        >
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

      {/* EXPLORATION LAYOUT */}

      <div className="cinematic-layout">

        {/* WORLD NAVIGATION */}

        <nav
          className="cinematic-navigation"
          aria-label="World locations"
        >
          <div className="cinematic-nav-heading">
            <small>THE WORLD</small>
            <h2>Eldermere</h2>
          </div>

          <div className="cinematic-location-list">
            {LOCATIONS.map(place => {
              const unlocked =
                world?.locations?.find(
                  item => item.name === place.id
                )?.unlocked ??
                (
                  place.id !== 'Abandoned Shrine' ||
                  ['explore_shrine', 'return_to_elden', 'completed']
                    .includes(questStep)
                )

              const active = location === place.id

              const hasQuest =
                activeGeneratedQuests.some(
                  quest =>
                    quest.investigationLocation === place.id &&
                    !quest.objectives?.[1]?.completed
                )

              return (
                <button
                  key={place.id}
                  type="button"
                  disabled={!unlocked || acting}
                  className={[
                    'cinematic-location',
                    active ? 'active' : '',
                    !unlocked ? 'locked' : ''
                  ].join(' ')}
                  onClick={() => travelTo(place.id)}
                >
                  <span className="cinematic-location-icon">
                    {place.icon}
                  </span>

                  <span className="cinematic-location-text">
                    {place.short}
                  </span>

                  {hasQuest && unlocked && (
                    <span className="cinematic-quest-marker">
                      ✦
                    </span>
                  )}

                  {!unlocked && (
                    <span className="cinematic-lock">
                      🔒
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <div className="cinematic-nav-footer">
            <span>✧ {discoveries.length} Discoveries</span>
            <span>✦ {activeQuestCount} Active Quests</span>
          </div>
        </nav>

        {/* MAIN ADVENTURE AREA */}

        <main className="cinematic-main">

          {/* SINGLE LOCATION SCENE */}

          <LivingAtmosphere location={location} />

          {/* MAIN QUEST HINT */}

          {questStep !== 'completed' && (
            <div className="cinematic-objective-bar">
              <span className="cinematic-objective-icon">
                ✦
              </span>

              <div>
                <small>CURRENT OBJECTIVE</small>
                <p>{MAIN_OBJECTIVES[questStep]}</p>
              </div>

              <button
                type="button"
                onClick={() => openJournal('quests')}
              >
                View Journal →
              </button>
            </div>
          )}

          {/* AVAILABLE NPCS */}

          <section className="cinematic-section">
            <div className="cinematic-section-heading">
              <div>
                <small>THE PEOPLE OF ELDERMERE</small>
                <h2>Nearby Characters</h2>
              </div>
            </div>

            {loading ? (
              <p className="cinematic-empty">
                Loading the world...
              </p>
            ) : locationNPCs.length > 0 ? (
              <div className="cinematic-npc-grid">
                {locationNPCs.map(npc => (
                  <button
                    type="button"
                    key={npc._id}
                    className="cinematic-npc-card"
                    onClick={() => setSelectedNPC(npc)}
                  >
                    <span
                      className="cinematic-npc-avatar"
                      style={{
                        backgroundImage:
                          `url("${import.meta.env.BASE_URL}artwork/characters/${npc.name.toLowerCase()}.webp")`
                      }}
                      role="img"
                      aria-label={`Portrait of ${npc.name}`}
                    />

                    <div>
                      <strong>{npc.name}</strong>
                      <small>{npc.title}</small>
                    </div>

                    <span className="cinematic-npc-arrow">
                      Speak →
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="cinematic-empty">
                No villagers are nearby. Explore the
                surroundings or travel elsewhere.
              </p>
            )}
          </section>

          {/* ENVIRONMENTAL EXPLORATION */}

          {events.length > 0 && (
            <section className="cinematic-section">
              <div className="cinematic-section-heading">
                <div>
                  <small>SEARCH THE ENVIRONMENT</small>
                  <h2>Points of Interest</h2>
                </div>
              </div>

              <div className="cinematic-interest-grid">
                {events.map(event => (
                  <div
                    key={event.key}
                    className={[
                      'cinematic-interest',
                      event.completed ? 'completed' : ''
                    ].join(' ')}
                  >
                    <span className="cinematic-interest-icon">
                      {event.symbol}
                    </span>

                    <h3>{event.title}</h3>
                    <p>{event.description}</p>

                    <button
                      type="button"
                      disabled={event.completed || acting}
                      onClick={() => investigateEvent(event)}
                    >
                      {event.completed
                        ? '✓ Discovered'
                        : 'Investigate →'}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* GENERATED QUEST INVESTIGATIONS */}

          {locationQuests.map(quest => {
            const investigated =
              quest.objectives?.[1]?.completed

            const questGiver = npcs.find(
              npc => npc._id === quest.npcId
            )

            return (
              <section
                key={quest._id}
                className="cinematic-quest-scene"
              >
                <small>✨ AI ADVENTURE</small>
                <h2>{quest.title}</h2>
                <p>{quest.description}</p>

                {!investigated ? (
                  <button
                    type="button"
                    disabled={acting}
                    onClick={() =>
                      performGeneratedAction(
                        quest,
                        'investigate'
                      )
                    }
                  >
                    🔍 Investigate {location}
                  </button>
                ) : (
                  <>
                    <div className="cinematic-evidence">
                      <strong>Discovered Evidence</strong>
                      <p>{quest.evidence}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        travelTo(
                          questGiver?.location ||
                          'Village Square'
                        )
                      }
                    >
                      Return to {questGiver?.name || 'Quest Giver'} →
                    </button>
                  </>
                )}
              </section>
            )
          })}

          {/* GENERATED QUEST REPORTS */}

          {readyToReport.map(quest => {
            const questGiver = npcs.find(
              npc => npc._id === quest.npcId
            )

            return (
              <section
                key={`report-${quest._id}`}
                className="cinematic-quest-scene"
              >
                <small>QUEST READY TO REPORT</small>
                <h2>{quest.title}</h2>

                <p>
                  Discuss your discovery with {questGiver?.name}
                  {' '}before completing the quest.
                </p>

                <div className="cinematic-evidence">
                  <p>{quest.evidence}</p>
                </div>

                <div className="cinematic-action-row">
                  <button
                    type="button"
                    onClick={() => setSelectedNPC(questGiver)}
                  >
                    💬 Speak with {questGiver?.name}
                  </button>

                  <button
                    type="button"
                    disabled={acting}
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
              </section>
            )
          })}

          {/* MISSING SHIPMENT */}

          {shipmentActive &&
            location === 'Forest Road' && (
              <section className="cinematic-quest-scene">
                <small>✦ SIDE QUEST</small>
                <h2>The Missing Shipment</h2>

                {!shipmentInvestigated ? (
                  <>
                    <p>
                      Search the abandoned trade route
                      for evidence of Garrick's missing wagon.
                    </p>

                    <button
                      type="button"
                      disabled={acting}
                      onClick={() =>
                        performSideQuestAction('investigate')
                      }
                    >
                      🔍 Investigate the Road
                    </button>
                  </>
                ) : (
                  <div className="cinematic-evidence">
                    <strong>Evidence Discovered</strong>
                    <p>{shipmentQuest.evidence}</p>
                    <p>Return to Garrick at the Trading Post.</p>
                  </div>
                )}
              </section>
            )}

          {shipmentActive &&
            shipmentInvestigated &&
            location === 'Trading Post' && (
              <section className="cinematic-quest-scene">
                <small>QUEST READY TO REPORT</small>
                <h2>The Missing Shipment</h2>

                <p>
                  Tell Garrick what you discovered
                  near the old mill and creek.
                </p>

                <button
                  type="button"
                  disabled={acting}
                  onClick={() =>
                    performSideQuestAction('report')
                  }
                >
                  📜 Report Findings
                </button>
              </section>
            )}

          {/* MAIN QUEST SHRINE */}

          {location === 'Abandoned Shrine' &&
            questStep === 'explore_shrine' && (
              <section className="cinematic-quest-scene">
                <small>✦ MAIN QUEST</small>
                <h2>The Ancient Relic</h2>

                <p>
                  A mysterious crystal rests upon
                  the ancient altar, emitting a
                  faint blue glow.
                </p>

                <button
                  type="button"
                  disabled={acting}
                  onClick={() =>
                    performQuestAction('collect_relic')
                  }
                >
                  🔮 Recover Ancient Relic
                </button>
              </section>
            )}

        </main>
      </div>

      {/* JOURNAL OVERLAY */}

      {journalOpen && (
        <div
          className="cinematic-journal-overlay"
          onClick={() => setJournalOpen(false)}
        >
          <div
            className="cinematic-journal"
            role="dialog"
            aria-modal="true"
            aria-label="Adventurer Journal"
            onClick={event => event.stopPropagation()}
          >
            <div className="cinematic-journal-header">
              <div>
                <small>THE ADVENTURER'S RECORD</small>
                <h2>Journal</h2>
              </div>

              <button
                type="button"
                onClick={() => setJournalOpen(false)}
                aria-label="Close journal"
              >
                ✕
              </button>
            </div>

            <div className="cinematic-journal-tabs">
              {JOURNAL_TABS.map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  className={
                    journalTab === tab.id
                      ? 'active'
                      : ''
                  }
                  onClick={() => setJournalTab(tab.id)}
                >
                  {tab.icon} {tab.label}
                </button>
              ))}
            </div>

            <div className="cinematic-journal-body">

              {/* QUESTS */}

              {journalTab === 'quests' && (
                <div className="cinematic-journal-content">
                  <div className="cinematic-journal-card">
                    <small>MAIN QUEST</small>
                    <h3>The Whispering Forest</h3>

                    <p className="cinematic-muted">
                      {MAIN_OBJECTIVES[questStep]}
                    </p>

                    <div className="cinematic-quest-steps">
                      {QUEST_STEPS.slice(0, -1).map(
                        (step, index) => {
                          const completed =
                            QUEST_STEPS.indexOf(questStep) > index

                          return (
                            <p key={step}>
                              {completed ? '✓' : '○'}
                              {' '}
                              {MAIN_OBJECTIVES[step]}
                            </p>
                          )
                        }
                      )}
                    </div>
                  </div>

                  <h3 className="cinematic-journal-subtitle">
                    Side Quests
                  </h3>

                  {sideQuests.length === 0 ? (
                    <p className="cinematic-muted">
                      No side quests discovered yet.
                    </p>
                  ) : (
                    sideQuests.map(quest => (
                      <div
                        key={quest._id}
                        className="cinematic-journal-card"
                      >
                        <small>
                          {quest.origin === 'generated'
                            ? '✨ AI ADVENTURE'
                            : '✦ SIDE QUEST'}
                        </small>

                        <h3>{quest.title}</h3>

                        <span className="cinematic-quest-status">
                          {quest.status}
                        </span>

                        <p>{quest.description}</p>

                        {quest.objectives.map(
                          (objective, index) => (
                            <p
                              key={index}
                              className="cinematic-objective-line"
                            >
                              {objective.completed
                                ? '✓'
                                : '○'}
                              {' '}
                              {objective.description}
                            </p>
                          )
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* INVENTORY */}

              {journalTab === 'inventory' && (
                <div className="cinematic-journal-content">
                  <h3>🎒 Your Inventory</h3>

                  {inventory.length === 0 ? (
                    <p className="cinematic-muted">
                      Your inventory is empty.
                    </p>
                  ) : (
                    inventory.map(item => (
                      <div
                        key={item._id}
                        className="cinematic-inventory-item"
                      >
                        <span>{item.symbol}</span>

                        <div>
                          <strong>{item.name}</strong>
                          <p>{item.description}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* DISCOVERIES */}

              {journalTab === 'discoveries' && (
                <div className="cinematic-journal-content">
                  <h3>🔎 Discoveries</h3>

                  {discoveries.length === 0 ? (
                    <p className="cinematic-muted">
                      Nothing discovered yet.
                    </p>
                  ) : (
                    discoveries.map(key => (
                      <div
                        key={key}
                        className="cinematic-discovery-item"
                      >
                        ✦ {key.replaceAll('_', ' ')}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* RELATIONSHIPS */}

              {journalTab === 'relationships' && (
                <div className="cinematic-journal-content">
                  <RelationshipPanel
                    gameSaveId={saveId}
                    refreshKey={relationshipRefreshKey}
                  />
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {/* NPC CHAT */}

      {selectedNPC && (
        <NPCChat
          npc={selectedNPC}
          gameSaveId={saveId}
          questStep={questStep}
          onQuestAction={performQuestAction}
          onClose={closeConversation}
        />
      )}

    </div>
  )
}

export default Village