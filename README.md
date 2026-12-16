# CEPCOM — ახალგაზრდული შესაძლებლობების პლატფორმა

## Run Locally After Downloading (ლოკალურად გაშვება)

> Do **not** open `index.html` directly by double-clicking it — React, TypeScript, and the Express AI backend must be run with Node.js (`v18+`, recommended `v22+`).

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a `.env` file (copy `.env.example`) and add your Gemini API key:
   ```env
   GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
   ```
3. Start the full-stack development server (frontend + `/api/*` Gemini backend):
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000` in your browser.

For production mode locally (requires Node.js `v22.18+`):
```bash
npm run build
NODE_ENV=production npm start
```

---

## Deploy on GitHub Pages (GitHub Pages-ზე გაშვება)

This repository includes `.github/workflows/deploy.yml` with relative asset paths (`base: './'`) so it builds and works under `https://<username>.github.io/<repo>/`.

1. Push all files to GitHub (`main` or `master` branch).
2. Open your repository on GitHub: **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Wait ~1 minute for the **Deploy CEPCOM to GitHub Pages** workflow to finish, then open your `.github.io` URL.

> **Note:** GitHub Pages hosts static files only. All browsing, category filters, live keyword search, Saved Posts, 50-photo Archive, and Portfolio Builder/Export work directly on GitHub Pages; live Gemini AI web search/chat (`/api/*`) requires running the Node.js server (`npm run dev` or deploying to Cloud Run / Render / Railway with `GEMINI_API_KEY`).
