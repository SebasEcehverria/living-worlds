import { apiFetch } from './utils/api'
import { useEffect, useState } from 'react'
import Village from './pages/Village'
import './App.css'

const SAVE_KEY = 'livingWorldsSaveId'

async function readResponse(response) {
  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Request failed.')
  }

  return data
}

function App() {
  const [playerName, setPlayerName] = useState('')
  const [menuScreen, setMenuScreen] = useState('main')

  const [serverStatus, setServerStatus] =
    useState('Connecting')

  const [gameSave, setGameSave] = useState(null)
  const [savedAdventure, setSavedAdventure] = useState(null)

  const [saveId, setSaveId] = useState(
    () => localStorage.getItem(SAVE_KEY)
  )

  const [loading, setLoading] = useState(false)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [error, setError] = useState('')

  const backgroundUrl =
    `${import.meta.env.BASE_URL}artwork/main-menu.webp`

  const serverOnline = serverStatus === 'Online'

  // =====================================
  // BACKEND HEALTH CHECK
  // =====================================

  useEffect(() => {
    let cancelled = false

    async function checkServer() {
      try {
        const response = await apiFetch('/api/health')
        const data = await readResponse(response)

        if (cancelled) return

        setServerStatus(
          data.status === 'ok' &&
          data.database === 'connected'
            ? 'Online'
            : 'Offline'
        )
      } catch {
        if (!cancelled) {
          setServerStatus('Offline')
        }
      }
    }

    checkServer()

    const timer = setInterval(checkServer, 30000)

    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [])

  // =====================================
  // LOAD SAVED ADVENTURE PREVIEW
  // =====================================

  useEffect(() => {
    if (gameSave || !serverOnline) return

    if (!saveId) {
      setSavedAdventure(null)
      return
    }

    let cancelled = false

    async function loadPreview() {
      setPreviewLoading(true)

      try {
        const response = await apiFetch(`/api/saves/${saveId}`
        )

        if (cancelled) return

        if (response.status === 404) {
          localStorage.removeItem(SAVE_KEY)
          setSaveId(null)
          setSavedAdventure(null)
          return
        }

        const data = await readResponse(response)

        if (!cancelled) {
          setSavedAdventure(data)
        }
      } catch {
        if (!cancelled) {
          setSavedAdventure(null)
        }
      } finally {
        if (!cancelled) {
          setPreviewLoading(false)
        }
      }
    }

    loadPreview()

    return () => {
      cancelled = true
    }
  }, [saveId, gameSave, serverOnline])

  // =====================================
  // CREATE NEW ADVENTURE
  // =====================================

  const startAdventure = async event => {
    event.preventDefault()

    const name = playerName.trim()

    if (!name || loading || !serverOnline) return

    if (saveId) {
      const confirmed = window.confirm(
        'Starting a new adventure will replace the adventure remembered by this browser. Your previous save will remain in the database. Continue?'
      )

      if (!confirmed) return
    }

    setLoading(true)
    setError('')

    try {
      const response = await apiFetch('/api/saves', {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json'
        },

        body: JSON.stringify({
          playerName: name
        })
      })

      const data = await readResponse(response)

      localStorage.setItem(SAVE_KEY, data._id)

      setSaveId(data._id)
      setSavedAdventure(data)
      setGameSave(data)
      setMenuScreen('main')
      setPlayerName('')
    } catch (err) {
      setError(
        err.message || 'Could not create your adventure.'
      )
    } finally {
      setLoading(false)
    }
  }

  // =====================================
  // CONTINUE ADVENTURE
  // =====================================

  const continueAdventure = async () => {
    if (!saveId || loading || !serverOnline) return

    setLoading(true)
    setError('')

    try {
      const response = await apiFetch(`/api/saves/${saveId}`
      )

      if (response.status === 404) {
        localStorage.removeItem(SAVE_KEY)

        setSaveId(null)
        setSavedAdventure(null)

        throw new Error(
          'This adventure no longer exists.'
        )
      }

      const data = await readResponse(response)

      setGameSave(data)
      setSavedAdventure(data)
    } catch (err) {
      setError(
        err.message || 'Could not load your adventure.'
      )
    } finally {
      setLoading(false)
    }
  }

  // =====================================
  // DELETE ADVENTURE
  // =====================================

  const deleteAdventure = async () => {
    if (!saveId || loading || !serverOnline) return

    const confirmed = window.confirm(
      `Permanently delete ${
        savedAdventure?.playerName || 'your saved'
      } adventure? This cannot be undone.`
    )

    if (!confirmed) return

    setLoading(true)
    setError('')

    try {
      const response = await apiFetch(`/api/saves/${saveId}`,
        {
          method: 'DELETE'
        }
      )

      if (!response.ok && response.status !== 404) {
        throw new Error(
          'Could not delete your adventure.'
        )
      }

      localStorage.removeItem(SAVE_KEY)

      setSaveId(null)
      setSavedAdventure(null)
      setMenuScreen('main')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // =====================================
  // RETURN TO MAIN MENU
  // =====================================

  const returnToMenu = () => {
    setGameSave(null)
    setMenuScreen('main')
    setPlayerName('')
    setError('')
  }

  // =====================================
  // ACTIVE GAME
  // =====================================

  if (gameSave) {
    return (
      <div className="app">
        <Village
          key={gameSave._id}
          gameSave={gameSave}
          onReturnToMenu={returnToMenu}
        />
      </div>
    )
  }

  // =====================================
  // SAVED ADVENTURE DETAILS
  // =====================================

  const savedLocation =
    savedAdventure?.location === 'village'
      ? 'Village Square'
      : savedAdventure?.location || 'Village Square'

  const savedQuestStatus =
    savedAdventure?.questStatus === 'completed'
      ? 'Main quest completed'
      : savedAdventure?.questStatus === 'active'
      ? 'Adventure in progress'
      : 'A new journey'

  const discoveryCount =
    savedAdventure?.discoveries?.length || 0

  const inventoryCount =
    savedAdventure?.inventory?.length || 0

  const lastPlayed = savedAdventure?.updatedAt
    ? new Date(
        savedAdventure.updatedAt
      ).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      })
    : null

  // =====================================
  // CINEMATIC MAIN MENU
  // =====================================

  return (
    <div className="lw-menu">

      {/* BACKGROUND ARTWORK */}

      <div
        className="lw-menu-background"
        style={{
          backgroundImage: `url("${backgroundUrl}")`
        }}
      />

      <div className="lw-menu-vignette" />

      <div className="lw-menu-grain" />

      {/* AMBIENT PARTICLES */}

      <div
        className="lw-menu-particles"
        aria-hidden="true"
      >
        {Array.from({ length: 18 }, (_, index) => (
          <span
            key={index}
            style={{
              left: `${(index * 19 + 5) % 100}%`,
              top: `${35 + (index * 13) % 65}%`,
              animationDelay: `${index * 0.9}s`,
              animationDuration:
                `${12 + index % 7}s`
            }}
          />
        ))}
      </div>

      {/* TOP BAR */}

      <header className="lw-menu-header">

        <div className="lw-menu-brand">
          <span className="lw-brand-mark">✦</span>

          <span>LIVING WORLDS</span>
        </div>

        <div
          className="lw-server-status"
          role="status"
        >
          <span
            className={
              `lw-server-dot ${serverStatus.toLowerCase()}`
            }
          />

          <span>
            {serverStatus === 'Online'
              ? 'World Online'
              : serverStatus === 'Offline'
              ? 'World Offline'
              : 'Connecting to World'}
          </span>
        </div>

      </header>

      {/* MAIN CONTENT */}

      <main className="lw-menu-main">

        <section className="lw-menu-content">

          {/* GAME TITLE */}

          <div className="lw-title-block">

            <p className="lw-menu-eyebrow">
              AN AI-POWERED FANTASY ADVENTURE
            </p>

            <div
              className="lw-title-emblem"
              aria-hidden="true"
            >
              ✧
            </div>

            <h1>
              LIVING
              <span>WORLDS</span>
            </h1>

            <h2>The Talking Village</h2>

            <div
              className="lw-title-ornament"
              aria-hidden="true"
            >
              <span />
              ✦
              <span />
            </div>

            <p className="lw-menu-description">
              Beyond the mist lies a village filled
              with forgotten legends, hidden mysteries,
              and characters who remember your story.
            </p>

            <p className="lw-menu-tagline">
              Every conversation matters.
              Every discovery leaves a mark.
            </p>

          </div>

          {/* MAIN MENU OPTIONS */}

          {menuScreen === 'main' && (
            <div className="lw-menu-options">

              <button
                type="button"
                className="lw-menu-button primary"
                disabled={!serverOnline || loading}
                onClick={() => {
                  setError('')
                  setMenuScreen('new')
                }}
              >
                <span className="lw-button-icon">
                  ✦
                </span>

                <span className="lw-button-text">
                  <strong>Begin Adventure</strong>

                  <small>
                    Write a new story in Eldermere
                  </small>
                </span>

                <span className="lw-button-arrow">
                  ›
                </span>
              </button>

              <button
                type="button"
                className="lw-menu-button secondary"
                disabled={
                  !saveId ||
                  loading ||
                  !serverOnline
                }
                onClick={() => {
                  setError('')
                  setMenuScreen('continue')
                }}
              >
                <span className="lw-button-icon">
                  ◈
                </span>

                <span className="lw-button-text">
                  <strong>Continue Adventure</strong>

                  <small>
                    {saveId
                      ? 'Return to your saved journey'
                      : 'No saved adventure found'}
                  </small>
                </span>

                <span className="lw-button-arrow">
                  ›
                </span>
              </button>

            </div>
          )}

          {/* NEW ADVENTURE */}

          {menuScreen === 'new' && (
            <form
              className="lw-menu-panel"
              onSubmit={startAdventure}
            >

              <p className="lw-panel-eyebrow">
                CHAPTER ONE
              </p>

              <h3>A New Beginning</h3>

              <p className="lw-panel-description">
                Every legend begins somewhere.
                What name will the people of Eldermere
                remember?
              </p>

              <label
                className="lw-input-label"
                htmlFor="adventurer-name"
              >
                ADVENTURER NAME
              </label>

              <input
                id="adventurer-name"
                className="lw-name-input"
                type="text"
                placeholder="Enter your name..."
                value={playerName}
                onChange={event =>
                  setPlayerName(event.target.value)
                }
                maxLength={30}
                required
                autoFocus
                disabled={loading}
              />

              <button
                className="lw-panel-primary"
                type="submit"
                disabled={
                  loading ||
                  !playerName.trim() ||
                  !serverOnline
                }
              >
                {loading
                  ? 'Preparing your adventure...'
                  : 'Enter Eldermere →'}
              </button>

              <button
                className="lw-panel-back"
                type="button"
                disabled={loading}
                onClick={() => {
                  setMenuScreen('main')
                  setError('')
                }}
              >
                ← Return to Main Menu
              </button>

            </form>
          )}

          {/* CONTINUE ADVENTURE */}

          {menuScreen === 'continue' && (
            <section className="lw-menu-panel">

              <p className="lw-panel-eyebrow">
                YOUR STORY AWAITS
              </p>

              <h3>Continue Your Journey</h3>

              {previewLoading ? (
                <p className="lw-panel-description">
                  Reading your adventure journal...
                </p>
              ) : savedAdventure ? (
                <div className="lw-save-card">

                  <div className="lw-save-heading">

                    <span className="lw-save-emblem">
                      ⚔
                    </span>

                    <div>
                      <h4>
                        {savedAdventure.playerName}
                      </h4>

                      <p>{savedQuestStatus}</p>
                    </div>

                  </div>

                  <div className="lw-save-location">
                    <span>CURRENT LOCATION</span>

                    <strong>
                      {savedLocation}
                    </strong>
                  </div>

                  <div className="lw-save-stats">

                    <div>
                      <strong>{discoveryCount}</strong>
                      <small>Discoveries</small>
                    </div>

                    <div>
                      <strong>{inventoryCount}</strong>
                      <small>Inventory Items</small>
                    </div>

                  </div>

                  {lastPlayed && (
                    <p className="lw-last-played">
                      Last played: {lastPlayed}
                    </p>
                  )}

                </div>
              ) : (
                <p className="lw-panel-description">
                  {saveId
                    ? 'A saved adventure is remembered by this browser.'
                    : 'No saved adventure is available.'}
                </p>
              )}

              <button
                type="button"
                className="lw-panel-primary"
                disabled={
                  !saveId ||
                  loading ||
                  !serverOnline
                }
                onClick={continueAdventure}
              >
                {loading
                  ? 'Returning to Eldermere...'
                  : 'Resume Adventure →'}
              </button>

              {saveId && (
                <button
                  type="button"
                  className="lw-delete-button"
                  disabled={loading || !serverOnline}
                  onClick={deleteAdventure}
                >
                  Delete Saved Adventure
                </button>
              )}

              <button
                type="button"
                className="lw-panel-back"
                disabled={loading}
                onClick={() => {
                  setMenuScreen('main')
                  setError('')
                }}
              >
                ← Return to Main Menu
              </button>

            </section>
          )}

          {/* ERROR AND SERVER FEEDBACK */}

          {error && (
            <div
              className="lw-menu-error"
              role="alert"
            >
              {error}
            </div>
          )}

          {serverStatus === 'Offline' && (
            <div
              className="lw-menu-error"
              role="status"
            >
              Eldermere is currently unreachable.
              Check that the game server is running.
            </div>
          )}

        </section>

      </main>

      {/* FOOTER */}

      <footer className="lw-menu-footer">

        <div className="lw-footer-theme">
          <span>EXPLORE</span>
          <span>✦</span>
          <span>DISCOVER</span>
          <span>✦</span>
          <span>REMEMBER</span>
        </div>

        <p>
          CS333 Final Project · Sebastian Echeverria
        </p>

        <span className="lw-release-version">
          Version 1.0
        </span>

      </footer>

    </div>
  )
}

export default App