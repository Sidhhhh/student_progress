# Run the app with Node.js + SQLite

1. Install dependencies:

```powershell
npm install
```

2. Start the server (serves frontend and API):

```powershell
npm start
```

3. Open http://localhost:3000 in your browser.

Notes:
- The server creates `data.sqlite` in the project root.
- To migrate existing data from the browser, POST a JSON payload like `{"students": [...], "marks": [...]}` to `/api/migrate`.
- The backend exposes REST endpoints under `/api/students` and `/api/marks`.
