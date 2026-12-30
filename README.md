# Dastavez (दस्तावेज़)

**Live site: [dastavez-fm75.onrender.com](https://dastavez-fm75.onrender.com)** (free hosting: the first visit after a quiet time takes about a minute)

Floods destroy crops, and often the papers that prove a farmer's claim. Dastavez puts the evidence for one field in one sealed file: satellite pictures, a photo, three separate witness answers and any paper the farmer has. **It never approves a claim. The officer decides.**

A student project made for the [Incursion hackathon](https://incursion.tech), problem FH-3, "Disaster Compensation Claim Reconstruction Using Geospatial Evidence".

![Village in 3D: taller means stronger evidence](docs/screenshots/village_3d.jpg)

| One claim and its four questions | All villages |
|---|---|
| ![Claim page](docs/screenshots/claim.jpg) | ![Villages](docs/screenshots/villages.jpg) |

| Panu, the guide, in Marathi | Farmer and witness phones, in Hindi |
|---|---|
| ![Guide](docs/screenshots/guide_marathi.jpg) | ![Phones](docs/screenshots/phones.jpg) |

![A recent disaster is added and claims are open](docs/screenshots/disasters.jpg)

<img src="docs/screenshots/which_field.jpg" width="560" alt="The witness first sees where the field is, in Marathi and Hindi">

## Start it

**Windows:** install [Python 3.11 or newer](https://www.python.org/downloads/) and tick "Add Python to PATH". Then double-click `start.bat`.
**Mac or Linux:** run `./start.sh`.

The first run installs everything and then asks where to keep the data: paste a **Neon** connection string, or press Enter to keep it on this computer. It makes secret keys, loads the villages (about 2 minutes with Neon) and opens http://localhost:8000.

### The public pages

| Page | What it is for |
|---|---|
| `/` | The page everyone sees first. Ten scenes, from the real flood of September 2025 on the Sina river to the login: the water falls and a flight goes down to the village, scattered evidence in one file, a bicycle ride along the stops of a claim, the four questions about one sample claim, a radar lens, the ten minutes of a witness, a seal that breaks when a digit is changed, and the paper form that can be heard. It leads to the officer and farmer logins. People who are logged in see **Open my office** or **My claims** there |
| `/guide` | How to use Dastavez, step by step, with real screens. `/guide#officer`, `/guide#farmer` and `/guide#witness` open the steps of one reader. Farmer and witness steps can be read aloud, and **Print this guide** gives a black-on-white copy. The officer guide has a **Try it** panel that runs the evidence rules on an example |
| `/evidence` | For judges and technical readers: what each source can and cannot see, how flood is measured, the measured results, every limit, and how the file is sealed |
| `/how` | A short overview: the farmer, the witnesses and the officer, one real screen each, with links into the guide |
| `/offices` | How a district could start, what the app needs to run, who sees what, and what is open before real use. It links to the proposed price |
| `/business` | The business case for judges and offices: who pays, a proposed price, the market in three rings with a small calculator, a three year target, risks and sources |
| `/about` | What the project is made for, the data and its credits, and every technology used |

These pages are loaded only by those who open them, so farmer and witness phones do not download them. A new visitor sees them in the language of the browser. All other pages start in Marathi. The officer menu and the farmer start page have a **Guide** link. Home and the same seven tabs stand on every screen: the login, the office, the admin page and the farmer's side (`web/src/Tabs.jsx`). Only the ten-minute page of a witness and the reading of a paper form go without.

- The sample readings, the sample seal and the lines of the form on `/` come from the engine: run `python tools/make_site_sample.py` after changing the rules, the form or the sample village.
- `web/src/site/sha.js` makes the same fingerprint as `engine/seal.py`, for the seal scene. A test compares them.
- `web/src/site/rules.js` is a copy of `engine/rules.py` for the **Try it** panel. Change both together: a test compares them for every choice on the panel.
- The numbers and limits on `/evidence` are the ones in this file. A test compares them too.
- The pictures in `web/src/site/shots` are screens of the app with sample data. Take them again when a screen changes.
- The words of `/how`, `/offices` and `/about` are in `web/src/site/siteText.js`. A test compares their numbers with this file and the code.
- The words of `/business` are in `web/src/site/businessText.js` and its numbers in `web/src/site/market.js`, which works out every total. Prices, the target and the plan are our own assumptions. A test checks them.
- Titles, descriptions and share pictures for links are set in `api/main.py` for these seven pages only. `python tools/make_share_pictures.py` makes the pictures. Links in messages use `PUBLIC_URL` from `.env`.

### Who can log in

| Login | Sees |
|---|---|
| Main officer, one login | Every village. Opens new villages and gives each its own login |
| Village office, one login per village | Only its own village |
| Farmer, Google or mobile number with PIN | Only their own claims |
| Witness, no account | One field, where it is, and three questions, through a link that works once and ends after 10 minutes |

The officer passwords are random on every computer. They are printed on screen and saved in `data/private/FIRST_LOGIN.txt`, which never goes to GitHub.

### Keep the data on Neon

1. Open [console.neon.tech](https://console.neon.tech), open the project and press **Connect**.
2. Copy the connection string. It starts with `postgresql://` and holds a password, so treat it like one.
3. Paste it when the first start asks for it. To switch later: `python manage.py neon`, then start again.

Names, numbers, photos and papers are encrypted before they reach Neon. The keys stay in `.env` on your side. Keep a private copy of `.env`: without it the saved names cannot be read. Teammates who use the same Neon database need the same `.env`.

### Use it with phones nearby

`localhost` works only on the computer that runs the app. To scan a printed form or a witness code with a phone on the same Wi-Fi, start with **`start_for_phones.bat`** (or `./start.sh --phones`) and print the forms again, so their codes carry this address. Phones share their location only with https pages, so for location use the hosted app.

### Record the voice for farmers with ElevenLabs

The farmer, witness and form pages can read aloud, for people who cannot read. Panu, the guide, is silent.

1. In [ElevenLabs](https://elevenlabs.io/app/developers/api-keys) make an API key with *Text to Speech: Access*, *Voices: Read*, *User: Read*.
2. Double-click **`record_voice.bat`** (or `python manage.py voice`) and paste the key. It is saved in `.env` only.
3. Listen to a voice, press Enter to take it or type another name. The recordings go to `data/voice` and are used at once.

All three languages need about 11,000 credits; a free account has 10,000 a month. Marathi and Hindi are recorded first. Run it again when there are new credits: only missing sentences are recorded. Sentences without a recording use the device's own voice. Only fixed sentences are sent, never a name or a claim. Free ElevenLabs accounts are for non-commercial use.

### Update from an older version

Stop the app. Copy `.env` and the `data/private` folder from the old folder into the new one, then start. Existing claims are joined to their disaster by themselves.

### Turn on Google sign-in for farmers

1. In [Google Cloud](https://console.cloud.google.com/apis/credentials) create an **OAuth client ID** of the type *Web application*.
2. Add the redirect address `http://localhost:8000/api/google/back`, and the same path on your public address.
3. Put the client ID and secret in `.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and start again.

Run `python manage.py google` to see the exact redirect address and what is still missing. The Google button appears only when both are set. We ask Google for the name only and store no email address.

On Windows, papers in English are read with the reader built into Windows, so nothing extra is needed. For papers in Marathi or Hindi, also install [Tesseract](https://github.com/UB-Mannheim/tesseract/wiki) with those languages. Both run on this computer; no paper is sent anywhere.

**With Docker (PostgreSQL + PostGIS):**

```bash
python tools/docker_env.py      # makes random database passwords
docker compose up --build
docker compose exec app cat data/private/FIRST_LOGIN.txt
```

### Put it online with Render

`render.yaml` holds the settings for [Render](https://render.com). It uses the Neon database that already holds your data.

1. On Render choose **New**, **Blueprint**, and this repository.
2. Render asks for the secret values. Copy them from your own `.env`. The three keys must be the same, or the saved names cannot be read.
3. When it is online, add `https://YOUR-ADDRESS.onrender.com/api/google/back` to the redirect addresses of the Google client.

The app learns its address from Render, so forms and witness links carry it. On the free plan the app sleeps after 15 quiet minutes, and the next visitor waits about a minute. Its disk is emptied at every restart: claims, photos and papers are safe in the database, the pictures of the 12 ready villages are part of the app, and those of other villages are made again when they are opened.

### Other commands

| Command | Does |
|---|---|
| `python manage.py create-admin` | Makes an admin with a password, authenticator code and backup codes |
| `python manage.py voice` | Records the sentences farmers and witnesses hear that have no recording yet |
| `python manage.py google` | Says what is still missing for Google sign-in. Never shows the secret |
| `python manage.py more-samples` | Adds more made-up farmers and claims to the villages already open |
| `python manage.py seed --live` | Loads the sample village with Savita's witness answers left open, to add them live |
| `python manage.py publish-proof --push` | Writes today's public proof and pushes it to GitHub |
| `python tools/verify_offline.py claim.pdf proofs/DAY.json` | Checks a claim PDF without our server |
| `python manage.py backup` / `restore FILE` | Encrypted copy of everything |
| `python manage.py erase-due` | Erases closed claims whose date has come |
| `python -m pytest -q` | Runs the automatic tests |

Run these inside the project's own Python: `.venv\Scripts\python` on Windows, `.venv/bin/python` on Mac or Linux.

To start again with fresh sample data, stop the app and delete the `data/private` folder. This removes every claim on that computer.

## Walk through it in five minutes

1. Press **Log in**, then **Officer**, and log in as the main officer. Press **Show me around** and let Panu guide you. Press play to watch the flood rise and drain.
2. Open **Savita (DZ-002)**. Three people wrote her name, but there is no paper, so the claim is *Partial*.
3. Add `data/samples/letter_savita.png` as a letter. The app reads the Marathi text. Confirm it and mark it *Checked*. The claim becomes *Verified*.
4. Open **Sunil (DZ-006)** and choose which farmer or village official to ask. Answer the 10-minute link in another window. The officer's screen changes by itself.
5. Press **Make the claim file**, download the PDF, change anything in it, and upload it on the check page. It turns red.
6. Compare **Ramesh** (witnesses disagree), **Kisan** (the satellite saw no water) and **Lata** (field too small to judge).

## What is inside

| Part | Features |
|---|---|
| **Villages** | 12 real villages in Solapur come ready. The main officer can open any of 232,571 villages in 9 states (48,108 in Maharashtra) with its real edge and fresh satellite pictures |
| **Disasters** | Add a flood, heavy rain or cyclone that just happened and choose its villages. Farmers can claim, and forms can be printed, from that minute. The app looks for satellite pictures every 6 hours and measures the waiting claims when they arrive. Each disaster keeps its own claims and pictures |
| **Village** | Three lists: claims, people, and the village in numbers. Shows who was flooded but has not claimed, with family size, crop, water source and field reading. The map can be coloured by claim status, who has claimed, water or crop, and the 3D height can show strength of evidence, water or lost greenness. Flood time machine and ISRO land use |
| **Finding things** | Ctrl K finds a farmer, claim, village or page. Alt 1 to 9 opens a page, `?` lists the shortcuts. Changing village and marking a paper can be undone |
| **Claim** | Before/after slider, crop history, four questions with reasons, 8-item checklist, next best step, points to check, how sure we are, earlier claims, full history |
| **Official photo** | A photo from a government team is compared with the marked field at once: inside, or how far away. Reads the location inside the file or printed on the photo |
| **Asking people** | The officer picks which farmers and which village official to ask. The witness is not told who claimed: they write the name of the person who grew the crop. First they see where the field is: the way from their own field and how many fields lie between, the distance from the village houses and the river (real landmarks from ISRO Bhuvan), a map, and a ground photo if the officer chooses one. "I do not know this field" ends the link and the officer asks someone else. The app compares it with the farmer's name across Marathi, Hindi and English spelling, and a doubtful match goes to the officer |
| **Form that can be heard** | The QR code on every page of the paper form opens a page that reads that page aloud, in three languages, without a login |
| **Paper first** | Printed forms in Marathi, Hindi and English, with a self declaration page and QR code, scan beside the typed answers, document checks, witness slips, printed receipt |
| **Settings** | The officer's name and designation (printed on new claim files and receipts, filled in for decisions), language, theme, Panu, a list of what each setting should be and what it is now, open logins and recent activity |
| **Phones** | Farmer and witness pages with one question per screen, read aloud, answer by voice, works offline and sends exactly once |
| **Sealed file** | Two-page PDF, SHA-256 history chain, Ed25519 signature, QR code, public daily proof |
| **Officer tools** | Paper reader, Ask the file, requests, notes, field-visit route, village report (PDF, CSV, GeoJSON) |
| **Officer's decision** | The officer marks a claim approved or not approved, after agreeing to six conditions and giving a name and post. A farmer with a phone login sees it there. Every decision also has a one-page signed receipt, whose QR code shows the officer and the decision in our record. The app itself never decides |
| **Layout** | One Menu button holds every page, the language and the account. The side panel, map tools and long sections fold away, and the choice is remembered. One teal colour, neon green for buttons, other colours only for data. The lines behind the pages are the edge of the real flood of 30 Sep 2025, traced from Sentinel-1. A sun or moon button in the menu switches between the light and dark theme. |
| **Any place** | Draw a box in India, choose a date, and the same engine runs on fresh pictures. It then explains the place: how much changed, water with and without crop loss, crop health before and after, water on each radar day, which kind of land was hit (ISRO Bhuvan), villages in the box, and where to send a field team first. Saved flood and farm-fire examples |
| **Safety and privacy** | Two-step login, area limits, encryption, consent, "My data", withdraw and erase |

Three languages: Marathi, Hindi and English, on screens, forms and claim files.

## How it works

```mermaid
flowchart LR
  O[Officer screens] --> A
  P[Farmer and witness phones] --> A
  A[FastAPI server] --> E[Evidence engine<br>NumPy, OpenCV]
  A --> D[(Neon PostgreSQL + PostGIS<br>or SQLite<br>with encrypted files)]
  E --> S[Saved Sentinel-1 and Sentinel-2 pictures]
  A -. new village or place .-> C[Planetary Computer<br>ISRO Bhuvan]
  A -. optional .-> G[Gemini, NASA FIRMS]
```

- **Flood:** a spot is newly wet if radar is below −14 dB after the flood, was above −14 dB before, and is at least 3 dB darker.
- **Crop damage:** greenness (NDVI) falls by 0.25 or more inside the field.
- **Right field:** the photo's location is within 30 m (verified) or 200 m (partial).
- **Who grew it:** two or more witnesses write the farmer's name on their own, and an officer has checked a paper.
- **Overall status** is the weakest of the four. **Strength** only sets the reading order.

These cut-offs are our starting points, not official limits. They are in `engine/rules.py` and `engine/satellite.py`.

## Measured results

| Check | Result |
|---|---|
| Sample village newly under water, 18 Sep / 30 Sep / 12 Oct 2025 | 12% / 28% / 2% |
| Two satellites agree, sample village: flooded squares that lost greenness, against dry ones | 93% (89 of 96) against 3% (8 of 258) |
| Same check, Punjab flood, September 2025 | 63% (634 of 1,007) against 3% (42 of 1,390) |
| Speed: 37,668 plots over 297 sq km, pictures already saved, 2 processors | about 0.04 seconds |

The satellite check shows agreement between two sources, not accuracy checked on the ground. Run it yourself on the **Checks** page.

**Timing test (hand against app): not done yet.** See `docs/timing_test.md`.

## What is real and what is made up

- **Real:** all satellite pictures, land use and village edges. Every satellite item id is in `data/satellite/scenes.json`.
- **Made up:** all people, field boundaries, claims, papers, witness answers and earlier claims. Sample photos are drawings, marked as samples.

| Source | Used for |
|---|---|
| Sentinel-1 radar | Flood water. Saved for the ready villages, fetched for new ones |
| Sentinel-2 | Crop greenness, clouds, colour pictures, farm-fire heat |
| ISRO Bhuvan, 2015-16 | Land use on the map and in claim files, houses and river for witness directions, and which kind of land was hit on **Any place** |
| NASA FIRMS | Fire points for new places, with a free key |
| DataMeet village edges, Census 2001 | Names and edges of villages in 9 states |
| Our own made-up fields, people and claims | Everything about persons, because real land records are private |

Contains modified Copernicus Sentinel data 2024 and 2025, processed by Microsoft Planetary Computer. Land use: ISRO/NRSC Bhuvan. Village edges: DataMeet community, Open Database License. Street map: OpenFreeMap, OpenMapTiles, OpenStreetMap contributors.

## Limits

- Directions count the made-up field plots, and houses come from the 2015-16 land-use map. If the map shows no houses inside the village, the middle of the village is used.
- A ground photo is shown to a witness only if the farmer agreed to the notice that says so. The officer must check that it shows no face, name or number.
- Claims are taken for disasters that leave water: flood, heavy rain, cyclone. Fire is shown on **Any place** but fire claims are not taken yet.
- After a new disaster the radar satellite may need 6 to 12 days to pass, and a clear crop picture can take longer. Until then those two questions stay open.
- Names are compared by spelling. Two people can have the same name, so the officer has the last word.
- Hearing a form needs a phone with internet, or the same Wi-Fi as the office computer.
- **Any place** gives measurements, not causes. Crop loss without water can also be harvest. The land-use map is from 2015-16, and Bhuvan gave no land use for the saved fire example.
- "Flooded, no claim yet" depends on radar and made-up field plots. It is a reason to ask, not a decision.
- Not tested with real farmers or officers.
- Village edges and names are from Census 2001. Some villages have changed since.
- Village names in Marathi and Hindi are written for the 12 ready villages only. Others show in English.
- A photo's location can be faked. An official photo helps, but it is not proof by itself.
- Witness links end after 10 minutes, so the witness needs internet in that time.
- Satellite detail is about 10 m, so very small fields stay uncertain.
- Radar passed on certain days only. A short flood in between can be missed.
- A fall in greenness shows damage or harvest, not the cause.
- On very wide rivers, wind-ruffled water can still be marked as newly wet in a few places.
- Witnesses can agree to lie. Separate answers make it harder, not impossible.
- The seal shows that something changed. It cannot tell whether the first answer was true.
- Voice, paper reading and AI can make mistakes, so a person always confirms.
- The paper reader works on printed text, not handwriting.
- Location, the microphone and offline use need HTTPS on phones.

## Safety and privacy

Passwords and PINs use Argon2. Names, numbers, photos and papers are encrypted with AES-GCM. Every private path checks the role and the area on the server, and the seven break-in tests from our plan run automatically (`tests/test_security.py`). The app is designed with DPDP principles in mind: see `/privacy` in the app.

The test officer logins have no authenticator step, because judges cannot share a phone. The test logins see made-up data only.

Known notice: Pillow 13.0.0 has CVE-2026-137940, about TIFF files and ImageMath. We use neither, and uploads accept only JPG, PNG and PDF.

## Optional keys (in `.env`)

| Key | Turns on |
|---|---|
| `GEMINI_API_KEY` | "Ask the file". Names and numbers are removed first. Without a key it answers with the matching facts of the file itself, word for word, each with its number |
| `ELEVENLABS_API_KEY` | Recording the voice for farmers. Not needed while the app runs |
| `FIRMS_MAP_KEY` | NASA fire points for new places. Without it, fire spots come from Sentinel-2 |
| `CONTACT_NAME`, `CONTACT_EMAIL`, `HOSTING` | Your details on the privacy page |

## Change the screens

```bash
cd web
npm install
npm run dev      # live preview, with the server running
npm run build    # update web/dist before you commit
```

## Tools and licences

- **Database:** Neon, PostgreSQL, PostGIS, SQLite, SQLAlchemy, Psycopg
- **Server:** Python, FastAPI, Pydantic, Uvicorn, HTTPX
- **Screens:** React, React Router, Vite, Node.js, Lucide icons
- **Maps and data:** MapLibre GL, OpenFreeMap, Microsoft Planetary Computer, ISRO Bhuvan, NASA FIRMS
- **Fields and photos:** NumPy, OpenCV, Shapely, Pillow, ImageHash
- **Papers:** Tesseract, Windows OCR, fpdf2, HarfBuzz, pypdf, qrcode, qrcode-svg
- **Safety and logins:** Argon2, AES-GCM, Ed25519, PyOTP, Google Sign-In
- **Voice and questions:** ElevenLabs, Web Speech API, Google Gemini
- **Without internet:** Service Worker, IndexedDB
- **Running and testing:** Docker, GitHub Actions, pytest, Ruff, Prettier, pip-audit

The people and plants on the website and in the app are drawings by DrawKit (Nature and Ecology Illustrations), recoloured and split into moving parts by `tools/make_characters.py`. Village edges: DataMeet (ODbL). Fonts: Mukta and Rozha One (SIL Open Font License, in `data/fonts`). Our code: MIT.

**AI tools:** the code, texts and Panu were made with Claude (Anthropic) for the team. When recorded, the voice for farmers is made with ElevenLabs.
