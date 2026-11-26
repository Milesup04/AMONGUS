# SpaceCrew Online

A browser multiplayer social-deduction game starter with private room codes, real-time movement, roles, tasks, reporting, emergency meetings and voting.

## Run locally
1. Install Node.js 18 or newer.
2. Open this folder in a terminal.
3. Run `npm install`
4. Run `npm start`
5. Open `http://localhost:3000`

For friends on the same Wi-Fi, share your computer's local network address and port 3000. For friends elsewhere, deploy the project to a Node.js host that supports persistent WebSocket connections (for example, a Node-capable app host). Set its start command to `npm start`.

## Important notes
- This is an original, fan-made social deduction game, not an official Among Us product.
- The spaceship layout, character art and interface are original approximations; proprietary Among Us map artwork, branding, sounds and exact assets are not included.
- The task interaction in this starter is a lightweight prototype. Expand `tasks` and the task modal in `public/game.js` to add fully featured minigames.
- For a public production release, add server-authoritative collision checks, rate limits, reconnect handling, robust task validation, server-side movement interpolation, moderation and anti-cheat protections.
- Current prototype supports 4–10 players, one or two impostors, private lobbies, task progress, kills, reporting and voting.
