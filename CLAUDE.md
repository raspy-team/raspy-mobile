# raspy-mobile (app)

Rules for anyone working in this repo. Folder, branch and deploy rules: `../raspy-api/CLAUDE.md`.

## Build and deploy
- When you change `vercel.json` (routing, headers), check the work branch's Vercel preview first: find it with `vercel ls`, then `vercel curl <path> --deployment <url> -- -sI` (sub-paths 200, headers, missing files 404). The preview shows success first, so confirm production by the changed `index-*.js` file name. Rapid curls hit a bot-check 403; use `vercel inspect`.
- The iPhone and Android apps load the production web, so web-only changes need no new upload. When the shell changes (plugins, permissions, icons), bump versionCode and rebuild. iPhone upload: `~/match/cto/context/ios-release.md` and `scripts/ios-upload.sh`.
- `npm run build` (production build) points `dist` at the production API, and local tokens get wiped with 401. After checking a production build, run `build:dev` again.
- This repo includes `phaser` (the plaza). In a working folder that links node_modules from elsewhere, run `npm ci` again.

## Code
- **When you change an API**, start the local server and run `npm run api:sync` to refresh the docs and types. The build fails if the app calls an API that doesn't exist (`scripts/check-api.mjs`).
- New code calls APIs through `GET`/`POST` in `src/api/client.ts` (paths, params and bodies are type-checked). Existing screens (about 40 files) keep `src/api/api.js`; don't migrate them on purpose.
- Don't poll the server when changing screens. Receive change signals with `refreshOnChange` in `src/websocket/userChannel.ts`.
- Use storage keys only through `src/utils/storage.ts` (`LS`, `SS`); `api.js` is the only exception.
- Handle back navigation with the three in `src/utils/backNav.ts` (`returnBack`, `confirmLeave`, `markDetour`). Don't use `transform` to move screens: the fixed header wobbles (11/15).

## Tests
- `npm run build` runs lint, types and tests together. Commit only after it passes.
- **Before you say it's fixed, see it on screen**: walk the path to the end in headless Chrome (390 wide and desktop) or the iOS simulator. For app-only bugs, build the real app on the simulator and reproduce first (11/12: the endless share-sheet loading was reported "fixed" three times by guesswork; the real cause was declaration order).
