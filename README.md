# Ketchup

Capstone prototype (team Mustard): plan hangouts by collecting availability and preferences in one shared link. Scope lives in `goals.md` and `abstract.md`.

## Run

For local development with nvm, select Node 24 in the terminal that will run Next.js.

```
nvm use 24         # first time: nvm install 24
npm install
npm run dev        # http://localhost:3000
npm test           # scheduling unit tests
npm run typecheck
```

Data is stored in a local SQLite file (`ketchup.db`, via Node's built-in `node:sqlite`, so Node 22.13+ is required). Delete the file to reset.
