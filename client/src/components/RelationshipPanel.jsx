import { apiFetch } from '../utils/api'

import { useEffect, useState } from 'react'
import './RelationshipPanel.css'

function getRelationshipStatus(trust) {
  if (trust >= 80) return 'Trusted'
  if (trust >= 60) return 'Friendly'
  if (trust >= 40) return 'Neutral'
  if (trust >= 20) return 'Cautious'
  return 'Distrustful'
}

function RelationshipPanel({ gameSaveId, refreshKey = 0 }) {
  const [relationships, setRelationships] = useState([])
  const [expandedNPC, setExpandedNPC] = useState(null)

  const [rumor, setRumor] = useState(null)
  const [rumorLoading, setRumorLoading] = useState(false)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    const loadRelationships = async () => {
      setLoading(true)
      setError('')

      try {
        const response = await apiFetch(`/api/relationships/${gameSaveId}`
        )

        if (!response.ok) {
          throw new Error('Failed to load relationships')
        }

        const data = await response.json()

        if (!cancelled) {
          setRelationships(data)
        }
      } catch (err) {
        if (!cancelled) {
          setError('Could not load relationships.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadRelationships()

    return () => {
      cancelled = true
    }
  }, [gameSaveId, refreshKey])

  // Retrieve Garrick's secret when trust is sufficient
  const revealMerchantRumor = async () => {
    setRumorLoading(true)
    setError('')

    try {
      const response = await apiFetch(`/api/relationships/${gameSaveId}/garrick/rumor`
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Rumor unavailable')
      }

      setRumor(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setRumorLoading(false)
    }
  }

  return (
    <div className="sidebar-panel">
      <h3>🤝 Relationships</h3>

      {loading && (
        <p className="sidebar-description">
          Loading relationships...
        </p>
      )}

      {error && (
        <p className="relationship-error" role="alert">
          {error}
        </p>
      )}

      {!loading && (
        <div className="relationship-list">
          {relationships.map(npc => {
            const expanded = expandedNPC === npc.npcId

            return (
              <div
                key={npc.npcId}
                className="relationship-entry"
              >
                <button
                  type="button"
                  className="relationship-header"
                  onClick={() => {
                    setExpandedNPC(expanded ? null : npc.npcId)
                    setRumor(null)
                  }}
                  aria-expanded={expanded}
                >
                  <span className="relationship-avatar">
                    {npc.symbol}
                  </span>

                  <span className="relationship-identity">
                    <strong>{npc.name}</strong>
                    <small>
                      {getRelationshipStatus(npc.trust)}
                    </small>
                  </span>

                  <span className="relationship-score">
                    {npc.trust}/100
                  </span>
                </button>

                <div className="relationship-track">
                  <div
                    className="relationship-fill"
                    style={{ width: `${npc.trust}%` }}
                  />
                </div>

                {expanded && (
                  <div className="relationship-memories">
                    <h4>Important Memories</h4>

                    {npc.memories.length === 0 ? (
                      <p>
                        You haven't shared any major
                        experiences with {npc.name} yet.
                      </p>
                    ) : (
                      <ul>
                        {npc.memories.map((memory, index) => (
                          <li key={memory.eventKey || index}>
                            {memory.content}
                          </li>
                        ))}
                      </ul>
                    )}

                    {/* Garrick's trust-gated interaction */}
                    {npc.name === 'Garrick' && (
                      <div className="relationship-unlock">
                        {npc.trust >= 60 ? (
                          <>
                            <span className="unlock-available">
                              🔓 Private Merchant Rumor
                            </span>

                            <button
                              type="button"
                              className="rumor-button"
                              disabled={rumorLoading}
                              onClick={revealMerchantRumor}
                            >
                              {rumorLoading
                                ? 'Listening...'
                                : 'Ask About Secret'}
                            </button>
                          </>
                        ) : (
                          <span className="unlock-locked">
                            🔒 Merchant Rumor — Requires 60 Trust
                          </span>
                        )}

                        {rumor && (
                          <div className="rumor-reveal">
                            <strong>{rumor.title}</strong>
                            <p>{rumor.message}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default RelationshipPanel
