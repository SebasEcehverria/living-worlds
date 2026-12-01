import { useEffect, useMemo, useState } from 'react'
import './LivingAtmosphere.css'

const SCENES = {
  'Village Square': {
    icon: '🏘️',
    title: 'The Village Square',
    subtitle: 'The Heart of Eldermere',
    details: [
      'The fountain ripples gently beneath the old stone archway.',
      'Two travelers exchange quiet stories beside the fountain.',
      'A distant bell rings somewhere beyond the village rooftops.',
      'The scent of freshly baked bread drifts across the cobblestones.'
    ],
    activity: {
      morning: 'Villagers begin opening their stalls for the day.',
      afternoon: 'Merchants and travelers fill the square with conversation.',
      evening: 'Shopkeepers begin closing their stalls as lanterns are lit.',
      night: 'The streets grow quiet beneath the glow of village lanterns.'
    }
  },

  'Trading Post': {
    icon: '⚒️',
    title: 'The Trading Post',
    subtitle: "Garrick's Corner of Eldermere",
    details: [
      'Wooden crates are stacked beside the counter.',
      'A collection of merchant ledgers rests beneath a flickering lantern.',
      'The smell of leather, parchment, and dried herbs fills the room.',
      'A small brass bell hangs beside the entrance.'
    ],
    activity: {
      morning: 'Garrick prepares his supplies for another day of trading.',
      afternoon: 'Garrick checks his ledger between conversations with travelers.',
      evening: 'Garrick organizes unsold goods and counts the day’s earnings.',
      night: 'A lantern burns behind the counter as Garrick reviews his records.'
    }
  },

  'Ancient Library': {
    icon: '📜',
    title: 'The Ancient Library',
    subtitle: 'Where Forgotten Stories Survive',
    details: [
      'Dust particles drift through narrow beams of light.',
      'A forgotten manuscript lies open on a wooden reading desk.',
      'The shelves creak softly beneath the weight of ancient volumes.',
      'A loose parchment flutters despite the still air.'
    ],
    activity: {
      morning: 'Elden sorts manuscripts and prepares his research notes.',
      afternoon: 'Elden studies old inscriptions beneath the library windows.',
      evening: 'Elden works by candlelight, comparing fragments of ancient texts.',
      night: 'A single lamp illuminates Elden’s desk among the darkened shelves.'
    }
  },

  'Forest Gate': {
    icon: '🏹',
    title: 'The Forest Gate',
    subtitle: 'Where Civilization Meets the Unknown',
    details: [
      'The leaves beyond the gate rustle in an unseen breeze.',
      'A raven watches silently from the top of the stone archway.',
      'Moss grows between the cracks of the ancient pillars.',
      'Somewhere in the forest, a branch snaps beneath an unseen weight.'
    ],
    activity: {
      morning: 'Lyra studies fresh tracks near the edge of the forest.',
      afternoon: 'Lyra surveys the treeline for signs of movement.',
      evening: 'Lyra prepares her bow as shadows lengthen between the trees.',
      night: 'Lyra remains alert, listening for movement beyond the gate.'
    }
  },

  'Forest Road': {
    icon: '🌲',
    title: 'The Forest Road',
    subtitle: 'An Old Path Through Ancient Woods',
    details: [
      'The wind carries the faint sound of running water.',
      'Deep wagon ruts vanish beneath fallen leaves.',
      'Birdsong fades as the road disappears between the trees.',
      'An old wooden sign creaks gently beside the abandoned path.'
    ],
    activity: {
      morning: 'Morning mist clings to the low branches.',
      afternoon: 'Sunlight breaks through the forest canopy in scattered beams.',
      evening: 'Long shadows stretch across the abandoned trade route.',
      night: 'The forest seems unusually quiet beneath the moonlight.'
    }
  },

  'Abandoned Shrine': {
    icon: '🔮',
    title: 'The Abandoned Shrine',
    subtitle: 'A Sanctuary Forgotten by Time',
    details: [
      'Ancient stonework glimmers faintly beneath the moss.',
      'Water drips steadily from the ruined ceiling.',
      'The air feels strangely warm near the central altar.',
      'Faded symbols cover the walls of the forgotten sanctuary.'
    ],
    activity: {
      morning: 'Soft sunlight filters through the broken ceiling.',
      afternoon: 'The shrine rests beneath the forest’s heavy silence.',
      evening: 'The last rays of sunlight illuminate the ancient altar.',
      night: 'Moonlight reveals patterns carved into the weathered stone.'
    }
  }
}

function getTimeOfDay(date) {
  const hour = date.getHours()

  if (hour >= 5 && hour < 11) {
    return 'morning'
  }

  if (hour >= 11 && hour < 17) {
    return 'afternoon'
  }

  if (hour >= 17 && hour < 21) {
    return 'evening'
  }

  return 'night'
}

const TIME_LABELS = {
  morning: {
    icon: '🌅',
    name: 'Morning'
  },
  afternoon: {
    icon: '☀️',
    name: 'Afternoon'
  },
  evening: {
    icon: '🌇',
    name: 'Evening'
  },
  night: {
    icon: '🌙',
    name: 'Night'
  }
}

function LivingAtmosphere({ location }) {
  const [now, setNow] = useState(() => new Date())
  const [detailIndex, setDetailIndex] = useState(0)

  const scene = SCENES[location] || SCENES['Village Square']

  const timeOfDay = getTimeOfDay(now)
  const timeInfo = TIME_LABELS[timeOfDay]

  // Update the clock every minute.
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date())
    }, 60000)

    return () => clearInterval(timer)
  }, [])

  // Rotate ambient descriptions periodically.
  useEffect(() => {
    setDetailIndex(0)

    const timer = setInterval(() => {
      setDetailIndex(current => current + 1)
    }, 16000)

    return () => clearInterval(timer)
  }, [location])

  const ambientDetail = useMemo(() => {
    return scene.details[
      detailIndex % scene.details.length
    ]
  }, [scene, detailIndex])

  const exploreNearby = () => {
    const target =
      document.querySelector('.world-interest-grid') ||
      document.querySelector('.world-encounters')

    target?.scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    })
  }

  return (
    <section
      className={`living-atmosphere atmosphere-${timeOfDay}`}
      aria-label={`${location} atmosphere`}
    >
      <div className="atmosphere-overlay" />

      <div className="atmosphere-particles">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>

      <div className="atmosphere-content">

        <div className="atmosphere-topline">
          <span className="atmosphere-world-label">
            ✦ THE WORLD OF ELDERMERE
          </span>

          <span className="atmosphere-time">
            {timeInfo.icon} {timeInfo.name}
          </span>
        </div>

        <div className="atmosphere-main">
          <div className="atmosphere-emblem">
            {scene.icon}
          </div>

          <p className="atmosphere-eyebrow">
            CURRENT LOCATION
          </p>

          <h2>{scene.title}</h2>

          <p className="atmosphere-subtitle">
            {scene.subtitle}
          </p>

          <div className="atmosphere-divider">
            ✦ ───────── ✦ ───────── ✦
          </div>

          <p className="atmosphere-description">
            {scene.activity[timeOfDay]}
          </p>
        </div>

        <div className="atmosphere-bottom">
          <div className="atmosphere-ambient">
            <span className="ambient-icon">✧</span>
            <span key={`${location}-${detailIndex}`}>
              {ambientDetail}
            </span>
          </div>

          <button
            type="button"
            className="atmosphere-explore"
            onClick={exploreNearby}
          >
            Explore Surroundings →
          </button>
        </div>
      </div>
    </section>
  )
}

export default LivingAtmosphere