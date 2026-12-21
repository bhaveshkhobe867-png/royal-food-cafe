# Royal Food Cafe: QR ordering

Static HTML/CSS/JS site + Firebase (Firestore + Auth). Customer site: `index.html`. Staff: `admin.html`.

## Setup (about 10 minutes)
1. console.firebase.google.com → create a project → add a **Web app** → paste its config into `firebase-config.js`.
2. **Build → Firestore Database** → create (production mode) → **Rules** → paste:
```
rules_version = '2';
service cloud.firestore { match /databases/{db}/documents {
  match /menu/{id} { allow read: if true; allow write: if request.auth != null; }
  match /orders/{id} {
    allow create: if request.resource.data.status == "pending" && request.resource.data.items.size() > 0;
    allow get: if true;
    allow list, update, delete: if request.auth != null;
  }
}}
```
3. **Build → Authentication** → enable **Email/Password** → add your staff user under *Users*. (Every signed-in user has staff access, so only add trusted staff.)
4. Deploy: drag this folder onto app.netlify.com/drop. Then in Firebase Authentication → Settings → **Authorized domains**, add your Netlify domain.
5. Open `/admin.html`, sign in, click **Load sample menu**, then **Table QR codes**, enter your Netlify URL, generate and print.

QR links look like `https://your-site.netlify.app/?table=5`. The table number is read automatically and locked at checkout.
Food photos load from Unsplash; swap any image URL in **Manage menu**. Edit address, phone and hours in `index.html` (Contact section).
