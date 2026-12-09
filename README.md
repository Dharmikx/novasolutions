# Nova Solutions website + enquiry backend

Website (`public/`) + Express/Node API (`src/`, `api/`) + MongoDB. Ready for Vercel.

```
public/index.html     the website (enquiry form posts to /api/inquiries)
public/admin.html     private dashboard to read enquiries (/admin.html)
api/index.js          Vercel entry for the Express app
src/                  app, MongoDB connection, model, routes, email
server.js             local dev server
.env.example          copy to .env and fill in
vercel.json           routes /api/* to the Express app
```

## 1. MongoDB Atlas (free)
1. Create a free cluster at mongodb.com/atlas.
2. Database Access: add a user with a password.
3. Network Access: **Add IP address 0.0.0.0/0** (Vercel has no fixed IP).
4. Connect > Drivers: copy the connection string into `MONGODB_URI`, with your password and a database name such as `/nova`.

## 2. Set your values
Copy `.env.example` to `.env` and fill it in. Create strong secrets with:
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

| Variable | Required | Purpose |
|---|---|---|
| MONGODB_URI | yes | Atlas connection string |
| ADMIN_KEY | yes (16+ chars) | Password for /admin.html |
| IP_SALT | recommended | Hashes visitor IPs for spam limits |
| SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM, NOTIFY_TO | optional | Email you every new enquiry (Gmail needs an App Password) |
| MAX_PER_HOUR | optional | Enquiries per visitor per hour (default 5) |
| ALLOWED_ORIGIN | optional | Only if site and API are on different domains |

Enquiries are always saved in MongoDB, even if email is not set up.

## 3. Run locally
```
npm install
npm run dev        # http://localhost:3000
```

## 4. Deploy on Vercel
1. Push this folder to a GitHub repo (`.env` is ignored by git).
2. Vercel > Add New Project > import the repo. No framework, no build command.
3. Settings > Environment Variables: add every variable from your `.env`.
4. Deploy, then open `https://YOUR-DOMAIN/api/health`. You should see `{"ok":true,"db":true}`.
5. Submit the form on the site, then open `https://YOUR-DOMAIN/admin.html` and sign in with `ADMIN_KEY`.

(CLI alternative: `npm i -g vercel && vercel --prod`, then add the env vars in the dashboard and redeploy.)

## Security notes
- The form has a hidden honeypot field, server-side validation and a per-visitor hourly limit stored in MongoDB.
- IP addresses are saved only as salted hashes.
- Admin endpoints need the `x-admin-key` header; the dashboard keeps the key in the tab session only.
- Rotate `ADMIN_KEY` in Vercel if it is ever shared.
