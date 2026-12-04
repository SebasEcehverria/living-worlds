# Living Worlds: The Talking Village

An AI-powered fantasy role-playing game where conversations, exploration,
and player decisions shape a persistent world.

Developed by Sebastian Echeverria for CS333 Web Programming
at Southern Oregon University.

## Live Application

**[Play Living Worlds](https://seabass.cis251296.projects.jetstream-cloud.org/living-worlds/)**

## Overview

Living Worlds is a full-stack fantasy adventure set in Eldermere,
a mysterious medieval village surrounded by an ancient forest.

Unlike traditional games that rely entirely on predefined dialogue,
Living Worlds integrates a large language model to generate contextual
NPC conversations and original side quests.

Characters remember previous conversations, respond to discoveries,
and develop relationships with the player. Adventures, inventory,
relationships, and world progression are stored persistently in MongoDB.

## Screenshots

### Welcome to Eldermere

![Living Worlds](client/public/artwork/main-menu.webp)

### Explore the Village

![Village Square](client/public/artwork/locations/village-square.webp)

### Discover Ancient Mysteries

![Abandoned Shrine](client/public/artwork/locations/abandoned-shrine.webp)

## Features

### Adventure Management

- Create a new adventure.
- Continue a previously saved adventure.
- Delete a saved adventure.
- Persist game progress in MongoDB.
- Remember the current adventure through browser local storage.

### AI-Powered Conversations

- Integration with Jetstream's Qwen-3.8-27B language model.
- Unique NPC personalities and character backgrounds.
- Persistent conversation history.
- Context-aware responses based on quests and discoveries.
- Character-specific suggested dialogue options.
- Custom player-written dialogue.
- Scripted fallback dialogue when AI inference is unavailable.

### Interactive Characters

| Character | Role | Location |
|-----------|------|----------|
| Garrick | Merchant | Trading Post |
| Lyra | Ranger | Forest Gate |
| Elden | Scholar | Ancient Library |

Each character has a distinct personality, original portrait,
conversation history, and persistent relationship with the player.

### World Exploration

Players can explore six unique locations:

- Village Square
- Trading Post
- Ancient Library
- Forest Gate
- Forest Road
- Abandoned Shrine

Locations feature environmental discoveries, original fantasy artwork,
ambient descriptions, animated particles, and time-of-day lighting.

Certain locations become available as the main storyline progresses.

### Quest System

Living Worlds supports three types of adventures:

#### Main Storyline

The Whispering Forest guides players through Eldermere's central mystery.

Players must speak with characters, obtain important items, unlock
locations, investigate the abandoned shrine, and recover an ancient relic.

#### Scripted Side Quests

Predefined adventures can be discovered naturally through conversation.

The Missing Shipment introduces players to the disappearance of a
merchant's wagon and its driver, Maren.

#### AI-Generated Adventures

Qwen can generate original structured side quests based on character
personality, player conversations, and established world lore.

Generated adventures support:

- Quest discovery
- Quest acceptance
- Investigation locations
- Evidence collection
- Character discussion
- Quest completion
- Relationship rewards
- Persistent quest progression

### Inventory

Players can collect and retain items throughout their adventure.

Available items include:

- Old Forest Map
- Ancient Relic
- Healing Potion
- Rusted Key
- Ancient Manuscript

### Character Relationships

NPC relationships evolve through player actions and completed quests.

Trust values are stored persistently and displayed through the
character interface.

### Cinematic Interface

- Full-screen illustrated main menu
- Illustrated environments
- Original AI-generated character portraits
- Responsive game interface
- Cinematic conversation windows
- Collapsible quest journal
- Contextual dialogue choices
- Ambient animations
- Dynamic environmental lighting
- Custom application favicon

## Technology Stack

### Frontend

- React
- JavaScript
- Vite
- HTML5
- CSS3

### Backend

- Node.js
- Express
- REST API
- Mongoose

### Database

- MongoDB

### Artificial Intelligence

- Qwen-3.8-27B
- Jetstream LLM inference service
- Contextual prompt construction
- Structured AI quest generation
- Scripted fallback responses

### Deployment

- Jetstream2
- Ubuntu
- Nginx
- PM2
- HTTPS
- Git and GitHub

## System Architecture

```mermaid
flowchart TD
    A[Player Browser] -->|HTTPS| B[Nginx]

    B --> C[React Frontend]
    B -->|REST API| D[Express Backend]

    D --> E[MongoDB]
    D -->|HTTPS Inference| F[Jetstream Qwen]

    E --> G[Game Saves]
    E --> H[NPC Conversations]
    E --> I[Quests]
    E --> J[Relationships]
    E --> K[Inventory and World State]

    F --> L[Contextual Dialogue]
    F --> M[Generated Adventures]
```

The frontend is served through Nginx as a production Vite build.

API requests are forwarded to an Express application managed by PM2.
MongoDB stores persistent game state, while the backend communicates
directly with Jetstream's Qwen inference service.

The deployed application does not require a local development server,
personal computer, or SSH tunnel.

## Project Structure

```text
living-worlds/
├── client/
│   ├── public/
│   │   ├── artwork/
│   │   │   ├── characters/
│   │   │   ├── locations/
│   │   │   └── main-menu.webp
│   │   └── favicon.svg
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── App.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── models/
│   ├── routes/
│   ├── seed/
│   ├── services/
│   ├── index.js
│   └── package.json
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 24
- npm
- MongoDB
- Git
- Access to a compatible Qwen inference endpoint for AI functionality

### Clone the Repository

```bash
git clone https://github.com/SebasEcehverria/living-worlds.git

cd living-worlds
```

### Install Backend Dependencies

```bash
cd server

npm ci
```

### Configure Environment Variables

Create a file named `.env` inside the `server` directory.

```env
PORT=3000
HOST=127.0.0.1
NODE_ENV=development

MONGO_URI=mongodb://127.0.0.1:27017/livingWorldsDB

QWEN_ENABLED=true
QWEN_MODEL=qwen-3.8-27b
QWEN_API_URL=https://llm.jetstream-cloud.org/qwen-3.8-27b/v1/chat/completions
```

An optional `QWEN_API_KEY` can be configured if required by
the inference provider.

If the inference endpoint is unavailable from your development
environment, set `QWEN_ENABLED=false` to use scripted dialogue.

AI-generated adventures require an available inference service.

Never commit environment files or API credentials to GitHub.

### Seed the Database

Ensure MongoDB is running before executing:

```bash
node seed/seedNPCs.js

node seed/seedItems.js

node seed/seedWorldFacts.js
```

The seed scripts populate the database with:

- Three NPCs
- Five inventory items
- Ten established world facts

### Start the Backend

```bash
npm run dev
```

The development backend runs at:

```text
http://localhost:3000
```

### Start the Frontend

Open a separate terminal.

```bash
cd living-worlds/client

npm ci

npm run dev
```

Open:

```text
http://localhost:5173
```

## API Overview

The Express backend provides REST endpoints for managing
game state and interactions.

| Endpoint | Purpose |
|----------|---------|
| `/api/health` | Backend and database health |
| `/api/saves` | Adventure management |
| `/api/npcs` | NPC information |
| `/api/items` | Inventory item definitions |
| `/api/conversations` | NPC conversations |
| `/api/sidequests` | Scripted side quests |
| `/api/generatedquests` | AI-generated adventures |
| `/api/relationships` | Character relationships |
| `/api/world` | Exploration and discoveries |

### Example Conversation Request

```http
POST /api/conversations/:saveId/:npcId/messages
Content-Type: application/json
```

```json
{
  "message": "Have you heard any unusual rumors about the forest?"
}
```

A successful response includes the NPC's reply, conversation history,
AI availability information, quest information, and response source.

The response source identifies whether the dialogue was generated
by Qwen or provided by the fallback system.

## Production Deployment

Living Worlds is deployed on an Ubuntu virtual machine hosted
through Jetstream2.

### Production Configuration

| Component | Configuration |
|-----------|---------------|
| Frontend | Vite production build |
| Frontend path | `/living-worlds/` |
| Public API path | `/living-worlds/api/` |
| Backend port | `3001` |
| Database | `livingWorldsDB` |
| Process manager | PM2 |
| Web server | Nginx |
| Encryption | HTTPS |
| AI model | Qwen-3.8-27B |

The production backend binds to localhost, and Nginx forwards
public API requests to the appropriate Express routes.

This isolates Living Worlds from other applications hosted
on the same server.

### Build the Frontend

```bash
cd client

npm ci

npm run build
```

The production build is generated in `client/dist`.

### Start the Production Backend

```bash
cd server

npm ci --omit=dev

pm2 start index.js --name living-worlds

pm2 save
```

Production environment variables must be configured separately,
including `PORT=3001` and the appropriate MongoDB and Qwen endpoints.

## Testing

The application was manually tested during development and after
production deployment.

Verified functionality includes:

- Adventure creation and loading
- Persistent game state
- NPC conversations
- Live Qwen-generated dialogue
- Scripted fallback dialogue
- Scripted quest discovery
- AI-generated adventures
- Quest acceptance and progression
- World exploration
- Inventory management
- Main storyline completion
- Character relationship progression
- Production API routing
- Production artwork delivery
- HTTPS deployment

Production builds completed successfully on both Windows
and Ubuntu.

Dependency installation audits reported zero known vulnerabilities
at the time of deployment.

## Known Limitations

Living Worlds is an educational prototype rather than a
commercial multiplayer game.

- Jetstream's shared inference service may occasionally become
  unavailable or return rate-limit errors.
- Scripted fallback dialogue maintains basic conversational
  functionality during AI outages.
- AI-generated quests require an available inference service.
- The browser remembers one adventure at a time.
- Full player authentication and authorization are not implemented.
- Public API endpoints should not be used to store sensitive
  personal information.
- AI-generated dialogue can occasionally introduce narrative
  inconsistencies.
- Environmental artwork uses static illustrations rather than
  a real-time graphical game engine.
- Testing was primarily manual rather than an automated test suite.

## Future Improvements

Potential future development includes:

- User authentication and multiple save slots
- Expanded world locations and storylines
- More complex branching narratives
- Additional NPCs
- Dynamic world events
- Improved AI narrative consistency
- Automated integration and regression tests
- API rate limiting and authorization
- Expanded relationship mechanics
- Sound effects and ambient music

## What I Learned

This project provided practical experience with:

- Full-stack MERN application development
- REST API design
- MongoDB database modeling
- Persistent application state
- Large language model integration
- Prompt engineering
- Structured AI-generated content
- Error handling and fallback systems
- Responsive interface design
- Git version control
- Linux server administration
- Nginx reverse proxy configuration
- Production deployment with PM2
- Debugging differences between development and production

One of the most significant challenges was integrating AI-generated
content into a structured game engine while maintaining persistent
state and consistent gameplay.

Another major challenge was deploying the application alongside
existing web applications without introducing routing conflicts.

## Author

**Sebastian Echeverria**

Southern Oregon University

Computer Science and Mathematics

CS333 Web Programming — Fall 2026

[GitHub](https://github.com/SebasEcehverria)

## Acknowledgments

- Southern Oregon University
- CS333 Web Programming
- Jetstream2 cloud infrastructure
- Qwen language model
- React, Express, MongoDB, and the open-source development community

Original fantasy artwork was generated using AI tools for this project.

---

*Every conversation matters. Every discovery leaves a mark.*

**Living Worlds: The Talking Village — Version 1.0**