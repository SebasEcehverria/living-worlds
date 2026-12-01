import { useEffect, useState } from 'react'
import NPCChat from '../components/NPCChat'
import RelationshipPanel from '../components/RelationshipPanel'

import './Village.css'
import './Quest.css'
import './SideQuestWorld.css'
import './WorldExploration.css'

const LOCATIONS = [
  {
    id: 'Village Square',
    name: 'Village Square',
    icon: '🏘️',
    subtitle: 'The Heart of Eldermere',
    description:
      'The village square is alive with merchants, travelers, and townsfolk. ' +
      'Cobblestone paths lead toward the trading post, ancient library, and forest gate.'
  },
  {
    id: 'Trading Post',
    name: 'Trading Post',
    icon: '⚒️',
    subtitle: "Garrick's Trading Post",
    description:
      'Wooden shelves overflow with supplies from distant settlements. ' +
      'Garrick keeps his trading records behind a worn wooden counter.'
  },
  {
    id: 'Ancient Library',
    name: 'Ancient Library',
    icon: '📚',
    subtitle: 'The Hall of Forgotten Knowledge',
    description:
      'Dusty manuscripts and ancient scrolls fill towering bookshelves. ' +
      'An unusual warmth lingers among the oldest collections.'
  },
  {
    id: 'Forest Gate',
    name: 'Forest Gate',
    icon: '🏹',
    subtitle: 'The Edge of the Whispering Forest',
    description:
      'An ancient stone archway marks the boundary between Eldermere ' +
      'and the wilderness. Moss-covered pillars bear markings worn by time.'
  },
  {
    id: 'Forest Road',
    name: 'Forest Road',
    icon: '🌲',
    subtitle: 'The Abandoned Trade Route',
    description:
      'An old road winds through the trees toward the mill and creek. ' +
      'Deep wheel ruts disappear beneath fallen leaves.'
  },
  {
    id: 'Abandoned Shrine',
    name: 'Abandoned Shrine',
    icon: '🏚️',
    subtitle: 'The Forgotten Sanctuary',
    description:
      'Hidden deep in the ancient forest, a crumbling shrine stands ' +
      'beneath enormous trees. Strange magical energy fills the air.'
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
  if (save.questStep) {
    return save.questStep
  }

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

function Village({ gameSave, onReturnToMenu }) {
  const [npcs, setNpcs] = useState([])
  const [selectedNPC, setSelectedNPC] = useState(null)

  const [save, setSave] = useState(gameSave)
  const [inventory, setInventory] = useState([])
  const [sideQuests, setSideQuests] = useState([])

  const [location, setLocation] = useState('Village Square')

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

  const shipmentQuest = sideQuests.find(
    quest => quest.questKey === 'missing_shipment'
  )

  const shipmentActive =
    shipmentQuest?.status === 'active'

  const shipmentInvestigated =
    shipmentQuest?.objectives?.[1]?.completed === true

  const generatedQuests = sideQuests.filter(
    quest => quest.origin === 'generated'
  )

  const activeGeneratedQuests = generatedQuests.filter(
    quest => quest.status === 'active'
  )

  const locationQuests = activeGeneratedQuests.filter(
    quest => quest.investigationLocation === location
  )

  const locationNPCs = npcs.filter(
    npc => npc.location === location
  )

  const canVisitShrine =
    questStep === 'explore_shrine' ||
    questStep === 'return_to_elden' ||
    questStep === 'completed'

  // =====================================
  // LOAD GAME DATA
  // =====================================

  const loadGame = async () => {
    const responses = await Promise.all([
      fetch('/api/npcs'),
      fetch(`/api/saves/${saveId}`),
      fetch(`/api/saves/${saveId}/inventory`),
      fetch(`/api/sidequests/${saveId}`)
    ])

    if (responses.some(response => !response.ok)) {
      throw new Error(
        'Failed to load game data.'
      )
    }

    const [
      npcData,
      saveData,
      inventoryData,
      sideQuestData
    ] = await Promise.all(
      responses.map(response => response.json())
    )

    setNpcs(npcData)
    setSave(saveData)
    setInventory(inventoryData.inventory || [])
    setSideQuests(sideQuestData)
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
          fetch(`/api/sidequests/${saveId}`)
        ])

        if (responses.some(response => !response.ok)) {
          throw new Error(
            'Could not load village data.'
          )
        }

        const results = await Promise.all(
          responses.map(response => response.json())
        )

        if (!cancelled) {
          setNpcs(results[0])
          setSave(results[1])
          setInventory(results[2].inventory || [])
          setSideQuests(results[3])
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    initialize()

    return () => {
      cancelled = true
    }
  }, [saveId])

  // =====================================
  // NAVIGATE BETWEEN LOCATIONS
  // =====================================

  const travelTo = destination => {
    if (
      destination === 'Abandoned Shrine' &&
      !canVisitShrine
    ) {
      setNotification(
        'The path to the abandoned shrine is not yet known. Progress through the main quest to unlock it.'
      )
      return
    }

    if (acting) return

    setLocation(destination)
    setSelectedNPC(null)
    setError('')

    const destinationData = LOCATIONS.find(
      place => place.id === destination
    )

    setNotification(
      `You arrive at ${destinationData?.name || destination}.`
    )

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })
  }

  // =====================================
  // MAIN QUEST ACTIONS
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

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Quest action failed.'
        )
      }

      setSave(data.gameSave)
      setInventory(data.gameSave.inventory || [])

      setSelectedNPC(null)
      setNotification(data.message)

      await loadGame()
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  // =====================================
  // SCRIPTED SIDE QUEST ACTIONS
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

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Side quest action failed.'
        )
      }

      await loadGame()

      setNotification(data.message)
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  // =====================================
  // GENERATED QUEST ACTIONS
  // =====================================

  const performGeneratedAction = async (
    quest,
    action
  ) => {
    if (acting) return

    // Investigation must happen at the correct place.
    if (
      action === 'investigate' &&
      quest.investigationLocation !== location
    ) {
      setError(
        `You must visit ${quest.investigationLocation} first.`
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

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Quest action failed.'
        )
      }

      await loadGame()

      setRelationshipRefreshKey(
        current => current + 1
      )

      if (action === 'investigate') {
        setNotification(
          `New evidence discovered: ${data.evidence}`
        )
      } else {
        setNotification(
          `Quest completed: ${data.quest.title}!`
        )
      }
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
      setError(
        'Could not refresh game progress.'
      )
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
            Your adventure through Eldermere
          </p>
        </div>

        <button
          className="village-menu-button"
          onClick={onReturnToMenu}
        >
          ← Main Menu
        </button>
      </div>

      {/* NOTIFICATIONS */}

      {notification && (
        <div
          className="quest-notification"
          role="status"
        >
          ✦ {notification}

          <button
            onClick={() => setNotification('')}
            aria-label="Dismiss notification"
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
            aria-label="Dismiss error"
          >
            ✕
          </button>
        </div>
      )}

      {/* WORLD NAVIGATION */}

      <div className="world-navigation">
        <div className="world-navigation-heading">
          <div>
            <p className="eyebrow">
              EXPLORE ELDERMERE
            </p>

            <h2>World Map</h2>
          </div>

          <span className="world-location-count">
            {LOCATIONS.length} Locations
          </span>
        </div>

        <div className="world-location-grid">
          {LOCATIONS.map(place => {
            const locked =
              place.id === 'Abandoned Shrine' &&
              !canVisitShrine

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
                disabled={locked || acting}
                className={
                  active
                    ? 'world-location active'
                    : locked
                    ? 'world-location locked'
                    : 'world-location'
                }
                onClick={() => travelTo(place.id)}
              >
                <span className="world-location-icon">
                  {place.icon}
                </span>

                <span className="world-location-name">
                  {place.name}
                </span>

                {locked && (
                  <span className="world-location-marker">
                    🔒
                  </span>
                )}

                {hasQuest && !locked && (
                  <span className="world-location-marker quest-marker">
                    ✦
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* MAIN GAME LAYOUT */}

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

            <h2>{currentLocation.name}</h2>

            <h3>{currentLocation.subtitle}</h3>

            <p>{currentLocation.description}</p>
          </div>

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
                No villagers are waiting here right now.
                Explore the area or travel somewhere else.
              </p>
            </div>
          )}

          {/* GENERATED QUEST INVESTIGATIONS */}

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
                  ✨ AI-GENERATED ADVENTURE
                </p>

                <h3>{quest.title}</h3>

                <p>{quest.description}</p>

                {!investigated ? (
                  <button
                    type="button"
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
                    <h4>🔎 Discovered Evidence</h4>

                    <p>{quest.evidence}</p>

                    <p>
                      Return to {questGiver?.name || 'the quest giver'}
                      {' '}and explain what you found.
                    </p>

                    <button
                      type="button"
                      className="secondary-button"
                      disabled={acting}
                      onClick={() =>
                        travelTo(
                          questGiver?.location ||
                          'Village Square'
                        )
                      }
                    >
                      Return to {questGiver?.name || 'Quest Giver'} →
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
                  className="world-quest-encounter"
                  key={`report-${quest._id}`}
                >
                  <p className="eyebrow">
                    QUEST READY TO REPORT
                  </p>

                  <h3>{quest.title}</h3>

                  <p>
                    You've discovered evidence.
                    Discuss it with {questGiver?.name}
                    {' '}before completing the quest.
                  </p>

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
                </div>
              )
            })}

          {/* SCRIPTED MISSING SHIPMENT */}

          {shipmentActive &&
            location === 'Forest Road' && (
              <div className="forest-road">
                <div className="forest-road-art">
                  🌲 🛤️ 🌲
                </div>

                <p className="eyebrow">
                  SIDE QUEST LOCATION
                </p>

                <h3>The Missing Shipment</h3>

                {!shipmentInvestigated ? (
                  <>
                    <p>
                      Search the old forest road
                      for clues about Garrick's
                      missing shipment.
                    </p>

                    <button
                      className="primary-button"
                      disabled={acting}
                      onClick={() =>
                        performSideQuestAction('investigate')
                      }
                    >
                      🔍 Investigate the Road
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

          {/* SCRIPTED SHIPMENT REPORT */}

          {shipmentActive &&
            shipmentInvestigated &&
            location === 'Trading Post' && (
              <div className="world-quest-encounter">
                <p className="eyebrow">
                  QUEST READY TO REPORT
                </p>

                <h3>The Missing Shipment</h3>

                <p>
                  Tell Garrick about the wagon tracks,
                  torn banner, and evidence near
                  the creek.
                </p>

                <button
                  className="primary-button"
                  disabled={acting}
                  onClick={() =>
                    performSideQuestAction('report')
                  }
                >
                  📜 Report Findings to Garrick
                </button>
              </div>
            )}

          {/* MAIN QUEST SHRINE */}

          {location === 'Abandoned Shrine' &&
            questStep === 'explore_shrine' && (
              <div className="forest-location">
                <span className="forest-symbol">
                  🔮
                </span>

                <h3>The Ancient Relic</h3>

                <p>
                  Deep inside the shrine, a mysterious
                  crystal rests upon an ancient altar.
                  A faint blue light fills the chamber.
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

        {/* QUEST JOURNAL SIDEBAR */}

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

                      <span>
                        {mainObjectives[step]}
                      </span>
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
                Speak with villagers to find adventures.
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

                    {quest.origin === 'generated' && (
                      <p className="world-journal-location">
                        📍 {quest.investigationLocation}
                      </p>
                    )}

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

      {/* RELATIONSHIPS */}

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