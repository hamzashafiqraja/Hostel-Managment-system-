# Deployment guide

Target: **MongoDB Atlas** (database) + **Render** (API) + **Vercel** (frontend) + **Cloudinary** (images).

## 1. MongoDB Atlas
1. Create a free cluster, a database user, and allow network access from Render (or `0.0.0.0/0` while testing).
2. Copy the connection string, e.g. `mongodb+srv://USER:PASS@cluster0.xxxx.mongodb.net/mirpur_hostel`.

## 2. Cloudinary
Create an account and copy cloud name, API key and API secret. Without them images go to local disk, which most hosts wipe on every deploy.

## 3. Backend on Render (Web Service)
- Root directory: `backend`
- Build command: `npm install`
- Start command: `npm start`
- Environment variables (see `backend/.env.example`):
  `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET` (32+ random chars, the server refuses to start in production otherwise), `CLIENT_URL=https://YOUR-APP.vercel.app`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, Cloudinary variables, optional SMTP variables.
- Health check path: `/api/health`
- Keep one instance (the cron jobs run inside the web process). If you scale out, set `ENABLE_CRON=false` on all but one.
- On first start the facility catalogue and the super admin are created. Do **not** run `npm run seed` on production unless you want demo data.

## 4. Frontend on Vercel
- Root directory: `frontend`, framework preset: Vite
- Build command `npm run build`, output `dist`
- Environment variable: `VITE_API_URL=https://YOUR-API.onrender.com`
- Add a rewrite so deep links work (create `frontend/vercel.json`, already included):
  `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }`

## 5. After deploying
1. Sign in as the admin and change the password.
2. Register a real hostel as an owner, upload documents, verify it as admin.
3. Replace the placeholder footer contact details (`frontend/src/components/layout/Layouts.jsx`) and the sample testimonials (`frontend/src/pages/public/Landing.jsx`).
4. Configure SMTP if you want email notifications.

## Security checklist
- Strong `JWT_SECRET`; HTTPS only; `CLIENT_URL` set to your exact frontend origin.
- Helmet, rate limiting (auth and API) and input validation are enabled by default.
- Private documents are not publicly served. Use Cloudinary (authenticated assets) in production.
