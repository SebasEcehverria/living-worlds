import { useEffect, useState } from 'react'
import NPCChat from '../components/NPCChat'
import RelationshipPanel from '../components/RelationshipPanel'
import LivingAtmosphere from '../components/LivingAtmosphere'

import './Village.css'
import './Quest.css'
import './SideQuestWorld.css'
import './WorldExploration.css'

const LOCATIONS = [
  {
    id: 'Village Square',
    icon: '🏘️',
    subtitle: 'The Heart of Eldermere',
    description:
      'Cobblestone paths surround a weathered fountain. ' +
      'Villagers gather here to exchange news, trade goods, ' +
      'and discuss the strange events beyond the forest.'
  },
  {
    id: 'Trading Post',
    icon: '⚒️',
    subtitle: "Garrick's Trading Post",
    description:
      'Shelves of supplies line the walls of the trading post. ' +
      'Merchant ledgers cover the counter, and travelers ' +
      'occasionally stop to exchange rumors.'
  },
  {
    id: 'Ancient Library',
    icon: '📚',
    subtitle: 'The Hall of Forgotten Knowledge',
    description:
      'Ancient manuscripts and forgotten histories fill the library. ' +
      'Elden spends his days studying the mysterious forces ' +
      'that once protected Eldermere.'
  },
  {
    id: 'Forest Gate',
    icon: '🏹',
    subtitle: 'The Edge of the Whispering Forest',
    description:
      'A stone archway stands between the village and the forest. ' +
      'Its moss-covered pillars bear the marks of a civilization ' +
      'older than Eldermere.'
  },
  {
    id: 'Forest Road',
    icon: '🌲',
    subtitle: 'The Abandoned Trade Route',
    description:
      'An overgrown road winds between ancient trees. ' +
      'The abandoned mill and a narrow creek lie farther ahead.'
  },
  {
    id: 'Abandoned Shrine',
    icon: '🏚️',
    subtitle: 'The Forgotten Sanctuary',
    description:
      'The ruined sanctuary stands beneath enormous trees. ' +
      'Ancient symbols cover its stonework, and a strange ' +
      'magical presence lingers within.'
  }
]

const mainObjectives = {
  meet_elden:
    'Speak with Elden at the Ancient Library.',
  visit_garrick:
    'Visit Garrick and obtain the Old Forest Map.',
  visit_lyra:
    'Show Lyra the map at the Forest Gate.',
  explore_shrine:
    'Explore the abandoned shrine and recover the Ancient Relic.',
  return_to_elden:
    'Return the Ancient Relic to Elden.',
  completed:
    'The Whispering Forest has been completed!'
}

const mainSteps = [
  'meet_elden',
  'visit_garrick',
  'visit_lyra',
  'explore_shrine',
  'return_to_elden',
  'completed'
]

function getQuestStep(save, inventory) {
  if (save.questStep) return save.questStep

  if (save.questStatus === 'completed') {
    return 'completed'
  }

  if (save.questStatus === 'active') {
    const hasMap = inventory.some(
      item => item.name === 'Old Forest Map'
    )

    return hasMap
      ? 'visit_lyra'
      : 'visit_garrick'
  }

  return 'meet_elden'
}

async function parseResponse(response) {
  const data = await response.json()

  if (!response.ok) {
    throw new Error(
      data.error || 'Something went wrong.'
    )
  }

  return data
}

function Village({ gameSave, onReturnToMenu }) {
  const [npcs, setNpcs] = useState([])
  const [selectedNPC, setSelectedNPC] = useState(null)

  const [save, setSave] = useState(gameSave)
  const [inventory, setInventory] = useState([])
  const [sideQuests, setSideQuests] = useState([])

  const [location, setLocation] = useState(
    gameSave.location === 'village'
      ? 'Village Square'
      : gameSave.location || 'Village Square'
  )

  const [world, setWorld] = useState(null)

  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)

  const [error, setError] = useState('')
  const [notification, setNotification] = useState('')

  const [
    relationshipRefreshKey,
    setRelationshipRefreshKey
  ] = useState(0)

  const saveId = gameSave._id

  const questStep = getQuestStep(
    save,
    inventory
  )

  const currentLocation =
    LOCATIONS.find(place => place.id === location) ||
    LOCATIONS[0]

  const locationNPCs = npcs.filter(
    npc => npc.location === location
  )

  const shipmentQuest = sideQuests.find(
    quest => quest.questKey === 'missing_shipment'
  )

  const shipmentActive =
    shipmentQuest?.status === 'active'

  const shipmentInvestigated =
    shipmentQuest?.objectives?.[1]?.completed === true

  const activeGeneratedQuests = sideQuests.filter(
    quest =>
      quest.origin === 'generated' &&
      quest.status === 'active'
  )

  const locationQuests = activeGeneratedQuests.filter(
    quest => quest.investigationLocation === location
  )

  const discoveries = world?.discoveries || []
  const events = world?.events || []

  const shrineUnlocked =
    questStep === 'explore_shrine' ||
    questStep === 'return_to_elden' ||
    questStep === 'completed'

  // =====================================
  // LOAD WORLD DATA
  // =====================================

  const loadWorld = async () => {
    const response = await fetch(
      `/api/world/${saveId}`
    )

    const data = await parseResponse(response)

    setWorld(data)
    setLocation(data.location)

    return data
  }

  // =====================================
  // LOAD GAME DATA
  // =====================================

  const loadGame = async () => {
    const responses = await Promise.all([
      fetch('/api/npcs'),
      fetch(`/api/saves/${saveId}`),
      fetch(`/api/saves/${saveId}/inventory`),
      fetch(`/api/sidequests/${saveId}`),
      fetch(`/api/world/${saveId}`)
    ])

    const results = await Promise.all(
      responses.map(parseResponse)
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

    const initialize = async () => {
      setLoading(true)

      try {
        const responses = await Promise.all([
          fetch('/api/npcs'),
          fetch(`/api/saves/${saveId}`),
          fetch(`/api/saves/${saveId}/inventory`),
          fetch(`/api/sidequests/${saveId}`),
          fetch(`/api/world/${saveId}`)
        ])

        const results = await Promise.all(
          responses.map(parseResponse)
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

  // =====================================
  // TRAVEL
  // =====================================

  const travelTo = async destination => {
    if (acting || destination === location) return

    setActing(true)
    setError('')
    setNotification('')

    try {
      const response = await fetch(
        `/api/world/${saveId}/travel`,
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

      const data = await parseResponse(response)

      setLocation(data.location)
      setSelectedNPC(null)

      await loadWorld()

      setNotification(data.message)

      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  // =====================================
  // ENVIRONMENTAL EXPLORATION
  // =====================================

  const investigateEvent = async event => {
    if (acting || event.completed) return

    setActing(true)
    setError('')
    setNotification('')

    try {
      const response = await fetch(
        `/api/world/${saveId}/discover`,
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

      const data = await parseResponse(response)

      await loadWorld()

      setRelationshipRefreshKey(
        current => current + 1
      )

      setNotification(
        `${data.title}: ${data.discovery}` +
        (data.trustAwarded
          ? ' Your relationship with a villager has improved!'
          : '')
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
      const response = await fetch(
        `/api/saves/${saveId}/quest/action`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ action })
        }
      )

      const data = await parseResponse(response)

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
      const response = await fetch(
        `/api/sidequests/${saveId}/missing_shipment/${action}`,
        {
          method: 'POST'
        }
      )

      const data = await parseResponse(response)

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
      location !== quest.investigationLocation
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
      const response = await fetch(
        `/api/generatedquests/${saveId}/${quest.questKey}/${action}`,
        {
          method: 'POST'
        }
      )

      const data = await parseResponse(response)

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
  // CLOSE CONVERSATION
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
  // RENDER
  // =====================================

  return (
    <div className="village-page world-page">

      {/* HEADER */}

      <div className="village-header">
        <div>
          <p className="eyebrow">
            LIVING WORLDS
          </p>

          <h1>The Talking Village</h1>

          <p className="village-subtitle">
            Explore Eldermere. Discover its secrets.
          </p>
        </div>

        <button
          className="village-menu-button"
          onClick={onReturnToMenu}
        >
          ← Main Menu
        </button>
      </div>

      {/* NOTIFICATION */}

      {notification && (
        <div
          className="quest-notification"
          role="status"
        >
          ✦ {notification}

          <button
            onClick={() => setNotification('')}
          >
            ✕
          </button>
        </div>
      )}

      {error && (
        <div
          className="quest-error"
          role="alert"
        >
          {error}

          <button
            onClick={() => setError('')}
          >
            ✕
          </button>
        </div>
      )}
      
      <LivingAtmosphere location={location} />
      {/* WORLD MAP */}

      <div className="world-navigation">
        <div className="world-navigation-heading">
          <div>
            <p className="eyebrow">
              EXPLORE ELDERMERE
            </p>

            <h2>World Map</h2>
          </div>

          <span className="world-location-count">
            {discoveries.length} Discoveries
          </span>
        </div>

        <div className="world-location-grid">
          {LOCATIONS.map(place => {
            const unlocked =
              world?.locations?.find(
                item => item.name === place.id
              )?.unlocked ??
              (
                place.id !== 'Abandoned Shrine' ||
                shrineUnlocked
              )

            const active =
              location === place.id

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
                className={
                  active
                    ? 'world-location active'
                    : !unlocked
                    ? 'world-location locked'
                    : 'world-location'
                }
                onClick={() => travelTo(place.id)}
              >
                <span className="world-location-icon">
                  {place.icon}
                </span>

                <span className="world-location-name">
                  {place.id}
                </span>

                {!unlocked && (
                  <span className="world-location-marker">
                    🔒
                  </span>
                )}

                {hasQuest && unlocked && (
                  <span className="world-location-marker quest-marker">
                    ✦
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* MAIN LAYOUT */}

      <div className="game-layout">
        <section className="village-main">

          {/* CURRENT LOCATION */}

          <div className="world-scene">
            <div className="world-scene-symbol">
              {currentLocation.icon}
            </div>

            <p className="eyebrow">
              CURRENT LOCATION
            </p>

            <h2>{location}</h2>

            <h3>{currentLocation.subtitle}</h3>

            <p>{currentLocation.description}</p>
          </div>

          {/* ENVIRONMENTAL INTERACTIONS */}

          {events.length > 0 && (
            <div className="world-quest-encounter">
              <p className="eyebrow">
                🔍 EXPLORE YOUR SURROUNDINGS
              </p>

              <h3>Points of Interest</h3>

              <p>
                Examine your surroundings to discover
                information about Eldermere.
              </p>

              <div className="world-interest-grid">
                {events.map(event => (
                  <div
                    key={event.key}
                    className={
                      event.completed
                        ? 'world-interest completed'
                        : 'world-interest'
                    }
                  >
                    <span className="world-interest-icon">
                      {event.symbol}
                    </span>

                    <h4>{event.title}</h4>

                    <p>{event.description}</p>

                    <button
                      type="button"
                      className="secondary-button"
                      disabled={event.completed || acting}
                      onClick={() =>
                        investigateEvent(event)
                      }
                    >
                      {event.completed
                        ? '✓ Discovered'
                        : '🔍 Investigate'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* NPC ENCOUNTERS */}

          {loading ? (
            <div className="npc-loading">
              Loading the world...
            </div>
          ) : locationNPCs.length > 0 ? (
            <div className="world-encounters">
              <h3>✦ Characters Here</h3>

              <div className="npc-grid">
                {locationNPCs.map(npc => (
                  <button
                    key={npc._id}
                    className="npc-card"
                    onClick={() => setSelectedNPC(npc)}
                  >
                    <div
                      className={`npc-art ${npc.name.toLowerCase()}`}
                    >
                      <span>{npc.symbol}</span>
                    </div>

                    <div className="npc-info">
                      <span className="npc-location">
                        {npc.location}
                      </span>

                      <h3>{npc.name}</h3>

                      <p className="npc-title">
                        {npc.title}
                      </p>

                      <span className="npc-action">
                        Speak with {npc.name} →
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="world-empty">
              <p>
                No villagers are waiting here.
                Explore the surroundings or travel onward.
              </p>
            </div>
          )}

          {/* GENERATED QUEST LOCATIONS */}

          {locationQuests.map(quest => {
            const investigated =
              quest.objectives?.[1]?.completed

            const questGiver = npcs.find(
              npc => npc._id === quest.npcId
            )

            return (
              <div
                key={quest._id}
                className="world-quest-encounter"
              >
                <p className="eyebrow">
                  ✨ AI ADVENTURE
                </p>

                <h3>{quest.title}</h3>
                <p>{quest.description}</p>

                {!investigated ? (
                  <button
                    className="primary-button"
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
                  <div className="world-clue">
                    <h4>🔎 Quest Evidence</h4>

                    <p>{quest.evidence}</p>

                    <p>
                      Return to {questGiver?.name || 'the quest giver'}
                      {' '}to discuss your discovery.
                    </p>

                    <button
                      className="secondary-button"
                      disabled={acting}
                      onClick={() =>
                        travelTo(
                          questGiver?.location ||
                          'Village Square'
                        )
                      }
                    >
                      Return to Quest Giver →
                    </button>
                  </div>
                )}
              </div>
            )
          })}

          {/* GENERATED QUEST REPORTING */}

          {activeGeneratedQuests
            .filter(quest => {
              const questGiver = npcs.find(
                npc => npc._id === quest.npcId
              )

              return (
                quest.objectives?.[1]?.completed &&
                questGiver?.location === location
              )
            })
            .map(quest => {
              const questGiver = npcs.find(
                npc => npc._id === quest.npcId
              )

              return (
                <div
                  key={`report-${quest._id}`}
                  className="world-quest-encounter"
                >
                  <p className="eyebrow">
                    QUEST READY TO REPORT
                  </p>

                  <h3>{quest.title}</h3>

                  <div className="world-clue">
                    <p>{quest.evidence}</p>
                  </div>

                  <div className="world-action-row">
                    <button
                      className="secondary-button"
                      onClick={() =>
                        setSelectedNPC(questGiver)
                      }
                    >
                      💬 Speak with {questGiver?.name}
                    </button>

                    <button
                      className="primary-button"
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

                  <p>
                    Discuss your findings with the
                    quest giver before completing.
                  </p>
                </div>
              )
            })}

          {/* MISSING SHIPMENT */}

          {shipmentActive &&
            location === 'Forest Road' && (
              <div className="forest-road">
                <div className="forest-road-art">
                  🌲 🛤️ 🌲
                </div>

                <h3>The Missing Shipment</h3>

                {!shipmentInvestigated ? (
                  <>
                    <p>
                      Investigate the abandoned trade
                      route and search for clues.
                    </p>

                    <button
                      className="primary-button"
                      disabled={acting}
                      onClick={() =>
                        performSideQuestAction('investigate')
                      }
                    >
                      🔍 Investigate Forest Road
                    </button>
                  </>
                ) : (
                  <div className="world-clue">
                    <h4>Evidence Discovered</h4>

                    <p>{shipmentQuest.evidence}</p>

                    <p>
                      Return to Garrick at the
                      Trading Post.
                    </p>
                  </div>
                )}
              </div>
            )}

          {shipmentActive &&
            shipmentInvestigated &&
            location === 'Trading Post' && (
              <div className="world-quest-encounter">
                <h3>The Missing Shipment</h3>

                <p>
                  Report your findings to Garrick.
                </p>

                <button
                  className="primary-button"
                  disabled={acting}
                  onClick={() =>
                    performSideQuestAction('report')
                  }
                >
                  📜 Report Findings
                </button>
              </div>
            )}

          {/* ABANDONED SHRINE */}

          {location === 'Abandoned Shrine' &&
            questStep === 'explore_shrine' && (
              <div className="forest-location">
                <span className="forest-symbol">
                  🔮
                </span>

                <h3>The Ancient Relic</h3>

                <p>
                  A glowing crystal rests upon
                  the ancient altar.
                </p>

                <button
                  className="primary-button"
                  disabled={acting}
                  onClick={() =>
                    performQuestAction('collect_relic')
                  }
                >
                  🔮 Recover Ancient Relic
                </button>
              </div>
            )}

        </section>

        {/* SIDEBAR */}

        <aside className="game-sidebar">

          {/* PLAYER */}

          <div className="sidebar-panel">
            <h3>⚔ Adventurer</h3>

            <p>
              <strong>Name</strong>
              <span>{save.playerName}</span>
            </p>

            <p>
              <strong>Location</strong>
              <span>{location}</span>
            </p>

            <p>
              <strong>Discoveries</strong>
              <span>{discoveries.length}</span>
            </p>
          </div>

          {/* MAIN QUEST */}

          <div className="sidebar-panel">
            <h3>📜 Main Quest</h3>

            <div className="quest-name">
              The Whispering Forest
            </div>

            <div className="quest-status">
              Status: {(save.questStatus || 'not_started')
                .replaceAll('_', ' ')}
            </div>

            <p className="sidebar-description">
              {mainObjectives[questStep]}
            </p>

            <div className="quest-progress">
              {mainSteps.slice(0, -1).map(
                (step, index) => {
                  const complete =
                    mainSteps.indexOf(questStep) > index

                  return (
                    <div
                      key={step}
                      className={
                        complete
                          ? 'quest-step done'
                          : step === questStep
                          ? 'quest-step current'
                          : 'quest-step'
                      }
                    >
                      {complete ? '✓' : '○'}
                      <span>{mainObjectives[step]}</span>
                    </div>
                  )
                }
              )}
            </div>
          </div>

          {/* SIDE QUESTS */}

          <div className="sidebar-panel">
            <h3>✦ Quest Journal</h3>

            {sideQuests.length === 0 ? (
              <p className="sidebar-description">
                No side quests discovered yet.
              </p>
            ) : (
              <div className="journal-sidequests">
                {sideQuests.map(quest => (
                  <div
                    key={quest._id}
                    className="journal-sidequest"
                  >
                    <h4>
                      {quest.origin === 'generated'
                        ? '✨ '
                        : '✦ '}
                      {quest.title}
                    </h4>

                    <span
                      className={`journal-status ${quest.status}`}
                    >
                      {quest.status}
                    </span>

                    <div className="journal-objectives">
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
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* DISCOVERIES */}

          <div className="sidebar-panel">
            <h3>🔎 Discoveries</h3>

            {discoveries.length === 0 ? (
              <p className="sidebar-description">
                You haven't discovered anything yet.
              </p>
            ) : (
              <div className="world-discoveries">
                {discoveries.map(key => (
                  <div
                    key={key}
                    className="world-discovery-item"
                  >
                    ✓ {key.replaceAll('_', ' ')}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* INVENTORY */}

          <div className="sidebar-panel">
            <h3>🎒 Inventory</h3>

            {inventory.length === 0 ? (
              <p className="sidebar-description">
                Your inventory is empty.
              </p>
            ) : (
              <div className="inventory-list">
                {inventory.map(item => (
                  <div
                    key={item._id}
                    className="inventory-item"
                    title={item.description}
                  >
                    <span className="inventory-symbol">
                      {item.symbol}
                    </span>

                    <div className="inventory-details">
                      <strong>{item.name}</strong>

                      <span>
                        {item.questItem
                          ? 'Quest Item'
                          : item.type}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </aside>
      </div>

      {/* RELATIONSHIP PANEL */}

      <RelationshipPanel
        gameSaveId={save._id}
        refreshKey={relationshipRefreshKey}
      />

      {/* NPC CONVERSATION */}

      {selectedNPC && (
        <NPCChat
          npc={selectedNPC}
          gameSaveId={save._id}
          questStep={questStep}
          onQuestAction={performQuestAction}
          onClose={closeConversation}
        />
      )}
    </div>
  )
}

export default Village