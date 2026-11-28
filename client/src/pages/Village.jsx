
import { useEffect, useState } from 'react'
import NPCChat from '../components/NPCChat'
import './Village.css'
import './Quest.css'
import './SideQuestWorld.css'
import RelationshipPanel from '../components/RelationshipPanel'

const mainObjectives = {
  meet_elden: 'Speak with Elden at the Ancient Library.',
  visit_garrick: 'Visit Garrick and obtain the Old Forest Map.',
  visit_lyra: 'Show Lyra the map at the Forest Gate.',
  explore_shrine: 'Explore the forest and recover the Ancient Relic.',
  return_to_elden: 'Return the Ancient Relic to Elden.',
  completed: 'The Whispering Forest has been completed!'
}

const mainSteps = [
  'meet_elden',
  'visit_garrick',
  'visit_lyra',
  'explore_shrine',
  'return_to_elden',
  'completed'
]

function Village({ gameSave, onReturnToMenu }) {
  const [npcs, setNpcs] = useState([])
  const [selectedNPC, setSelectedNPC] = useState(null)

  const [save, setSave] = useState(gameSave)
  const [inventory, setInventory] = useState([])
  const [sideQuests, setSideQuests] = useState([])

  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)

  const [error, setError] = useState('')
  const [notification, setNotification] = useState('')
  const [relationshipRefreshKey, setRelationshipRefreshKey] = useState(0)

  const saveId = gameSave._id

  // Load all village data
  const loadGame = async () => {
    const [
      npcResponse,
      saveResponse,
      inventoryResponse,
      sideQuestResponse
    ] = await Promise.all([
      fetch('/api/npcs'),
      fetch(`/api/saves/${saveId}`),
      fetch(`/api/saves/${saveId}/inventory`),
      fetch(`/api/sidequests/${saveId}`)
    ])

    if (
      !npcResponse.ok ||
      !saveResponse.ok ||
      !inventoryResponse.ok ||
      !sideQuestResponse.ok
    ) {
      throw new Error('Failed to load game data')
    }

    const [
      npcData,
      saveData,
      inventoryData,
      sideQuestData
    ] = await Promise.all([
      npcResponse.json(),
      saveResponse.json(),
      inventoryResponse.json(),
      sideQuestResponse.json()
    ])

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
        // Avoid setting state after an abandoned load
        const [
          npcResponse,
          saveResponse,
          inventoryResponse,
          sideQuestResponse
        ] = await Promise.all([
          fetch('/api/npcs'),
          fetch(`/api/saves/${saveId}`),
          fetch(`/api/saves/${saveId}/inventory`),
          fetch(`/api/sidequests/${saveId}`)
        ])

        if (
          !npcResponse.ok ||
          !saveResponse.ok ||
          !inventoryResponse.ok ||
          !sideQuestResponse.ok
        ) {
          throw new Error('Could not load village data')
        }

        const results = await Promise.all([
          npcResponse.json(),
          saveResponse.json(),
          inventoryResponse.json(),
          sideQuestResponse.json()
        ])

        if (!cancelled) {
          setNpcs(results[0])
          setSave(results[1])
          setInventory(results[2].inventory || [])
          setSideQuests(results[3])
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
  }, [saveId])

  // Main quest compatibility with older saves
  let questStep = save.questStep

  if (!questStep) {
    if (save.questStatus === 'completed') {
      questStep = 'completed'
    } else if (save.questStatus === 'active') {
      const hasMap = inventory.some(
        item => item.name === 'Old Forest Map'
      )

      questStep = hasMap ? 'visit_lyra' : 'visit_garrick'
    } else {
      questStep = 'meet_elden'
    }
  }

  const shipmentQuest = sideQuests.find(
    quest => quest.questKey === 'missing_shipment'
  )

  const shipmentActive = shipmentQuest?.status === 'active'

  const shipmentInvestigated =
    shipmentQuest?.objectives?.[1]?.completed === true

  // Main quest actions
  const performQuestAction = async (action) => {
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
        throw new Error(data.error || 'Quest action failed')
      }

      setSave(data.gameSave)
      setInventory(data.gameSave.inventory || [])
      setSelectedNPC(null)
      setNotification(data.message)
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  // Side quest actions
  const performSideQuestAction = async (action) => {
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
        throw new Error(data.error || 'Side quest action failed')
      }

      await loadGame()
      setNotification(data.message)
    } catch (err) {
      setError(err.message)
    } finally {
      setActing(false)
    }
  }

  // Refresh side quests after closing an NPC conversation
  const closeConversation = async () => {
    setSelectedNPC(null)
    setRelationshipRefreshKey(current => current + 1)
  
    try {
      await loadGame()
    } catch (err) {
      setError('Could not refresh game progress.')
    }
  }

  return (
    <div className="village-page">

      {/* Village header */}
      <div className="village-header">
        <div>
          <p className="eyebrow">
            WELCOME TO YOUR ADVENTURE
          </p>

          <h1>The Talking Village</h1>

          <p className="village-subtitle">
            A peaceful settlement surrounded by ancient mysteries.
          </p>
        </div>

        <button
          className="village-menu-button"
          onClick={onReturnToMenu}
        >
          ← Main Menu
        </button>
      </div>

      {/* Notifications */}
      {notification && (
        <div className="quest-notification" role="status">
          ✦ {notification}

          <button onClick={() => setNotification('')}>
            ✕
          </button>
        </div>
      )}

      {error && (
        <div className="quest-error" role="alert">
          {error}

          <button onClick={() => setError('')}>
            ✕
          </button>
        </div>
      )}

      <div className="game-layout">

        {/* Main village */}
        <section className="village-main">

          <div className="village-intro">
            <span className="village-icon">🏰</span>

            <h2>Village of Eldermere</h2>

            <p>
              Cobblestone paths wind between timber-framed buildings.
              Merchants prepare their stalls while travelers gather
              near the village square.
            </p>

            <p>
              Three villagers catch your attention.
              Who will you speak with first?
            </p>
          </div>

          {/* NPCs */}
          {loading ? (
            <div className="npc-loading">
              Loading village...
            </div>
          ) : (
            <div className="npc-grid">
              {npcs.map(npc => (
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
                    <p className="npc-title">{npc.title}</p>

                    <span className="npc-action">
                      Speak with {npc.name} →
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Main quest shrine */}
          {questStep === 'explore_shrine' && (
            <div className="forest-location">
              <span className="forest-symbol">🌲</span>

              <h3>The Abandoned Shrine</h3>

              <p>
                Following Lyra's directions, you discover
                an ancient shrine hidden among the trees.
                A mysterious blue light glows inside.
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

          {/* Side quest forest road */}
          {shipmentActive && (
            <div className="forest-road">
              <div className="forest-road-art">🌲 🛤️ 🌲</div>

              <p className="eyebrow">SIDE QUEST LOCATION</p>
              <h3>The Forest Road</h3>

              {!shipmentInvestigated ? (
                <>
                  <p>
                    An abandoned trade route stretches toward the
                    old mill. Deep wagon tracks disappear into
                    the surrounding forest.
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
                <>
                  <p>
                    You've uncovered evidence near the old mill.
                    Return to Garrick and explain what you found.
                  </p>

                  <div className="evidence-card">
                    <strong>🔎 Discovered Evidence</strong>
                    <p>{shipmentQuest.evidence}</p>
                  </div>

                  <button
                    className="secondary-button"
                    disabled={acting}
                    onClick={() =>
                      performSideQuestAction('report')
                    }
                  >
                    📜 Report Findings to Garrick
                  </button>

                  <p className="forest-hint">
                    You must first tell Garrick about the evidence
                    in his conversation.
                  </p>
                </>
              )}
            </div>
          )}

        </section>

        {/* Sidebar */}
        <aside className="game-sidebar">

          {/* Player */}
          <div className="sidebar-panel">
            <h3>⚔ Adventurer</h3>

            <p>
              <strong>Name</strong>
              <span>{save.playerName}</span>
            </p>

            <p>
              <strong>Location</strong>
              <span>Eldermere</span>
            </p>
          </div>

          {/* Main quest */}
          <div className="sidebar-panel">
            <h3>📜 Main Quest</h3>

            <div className="quest-name">
              The Whispering Forest
            </div>

            <div className="quest-status">
              Status: {save.questStatus.replaceAll('_', ' ')}
            </div>

            <p className="sidebar-description">
              {mainObjectives[questStep]}
            </p>

            <div className="quest-progress">
              {mainSteps.slice(0, -1).map((step, index) => {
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
              })}
            </div>
          </div>

          {/* Side quests */}
          <div className="sidebar-panel">
            <h3>✦ Side Quests</h3>

            {sideQuests.length === 0 ? (
              <p className="sidebar-description">
                No side quests discovered yet.
                Talk to villagers to uncover new adventures.
              </p>
            ) : (
              <div className="journal-sidequests">
                {sideQuests.map(quest => (
                  <div
                    key={quest._id}
                    className="journal-sidequest"
                  >
                    <h4>{quest.title}</h4>

                    <span className={`journal-status ${quest.status}`}>
                      {quest.status}
                    </span>

                    <div className="journal-objectives">
                      {quest.objectives.map((objective, index) => (
                        <div key={index}>
                          {objective.completed ? '✓' : '○'}
                          {' '}{objective.description}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Inventory */}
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

      <RelationshipPanel
        gameSaveId={save._id}
        refreshKey={relationshipRefreshKey}
      />

      {/* AI NPC conversation */}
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
