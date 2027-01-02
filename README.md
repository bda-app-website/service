# Prarthana Bhavan Service app

Puts songs, Bible verses, prayer points, announcements and a timer on the projector, at **service.prarthanabhavan.com**.

- **Control** (`/`): what you use on the laptop or phone. Only these Google accounts can sign in: matthewperike@gmail.com, michaelperiker@gmail.com and prarthanabhavanbelgaum@gmail.com.
- **Projector screen** (`/screen`): open it from the control screen with **Open projector screen**. Then move it to the projector and click once for full screen.
- **Livestream strip** (`/overlay`): for the YouTube live. Add it in OBS as a Browser source, size 1920 x 1080.

Songs are read live from the Songbook, so new songs and Today's songs appear by themselves. The Songbook itself is never changed.

The Bible is inside the app and works without internet:
- English: King James Version (public domain).
- Kannada: Indian Revised Version (IRV), 2019, Bridge Connectivity Solutions, CC BY-SA 4.0.

## 1. GitHub

1. Create a new repository named **service**.
2. Unzip `service.zip` and upload everything inside it, keeping the folders: `public`, `wrangler.jsonc` and `README.md`.
3. Commit.

## 2. Cloudflare

1. Go to **Workers & Pages**, then **Create**, then **Import a repository**, and choose **service**.
2. Keep the name **service** and press **Deploy**.
3. Open the **service** project, then **Settings**, then **Domains & Routes**. Add a **Custom domain**: `service.prarthanabhavan.com`.

## 3. Firebase (project prarthana-bhavan)

1. Go to **Authentication**, then **Settings**, then **Authorized domains**. Add `service.prarthanabhavan.com`.
2. Go to **Firestore Database**, then the **Rules** tab. Replace everything with the contents of `firestore.rules` from `home-update.zip` and press **Publish**.

   The new part lets the projector screen read what's live, and keeps your prayer lists and song history private to you.

## Using it on Sunday

1. Connect the laptop to the projector, and set the displays to **Extend**, not mirror.
2. Open service.prarthanabhavan.com in Chrome and sign in.
3. Press **Open projector screen**. In Chrome it opens straight on the projector when it's allowed to; otherwise drag the window there. Click it once, or press F, for full screen.
4. **Songs:** Today's songs from the Songbook are at the top, or search by name or number. Tap a slide, or press Space for the next one.
5. **Bible:** type `john 3 16`, `ps 23`, `ಯೋಹಾನ 3 16` or `यूहन्ना 3 16` and press Enter, or pick the book and chapter. Next and Back move verse by verse. You can show English and Kannada together, or one language only.
6. **Listen for verses:** press **Start** in the box on the left and allow the microphone. When the preacher says a reference, like "John chapter 3 verse 16", it appears in the box. Press **Show** to put it on the screen.
   - Choose the language the preacher speaks.
   - It works in Chrome only, and best with a clear microphone near the speaker.
7. **Prayer points** and **Announcements:** each line becomes one slide. Announcements also come straight from the church calendar on the homepage.
8. **Announcements PPT:** each week, save the announcements deck as a **PDF**, then upload it under **PPT, photos and videos** with **Upload this week's slides**. Each page becomes a slide, shown full screen, and Next moves through them. A new upload replaces last week's slides.
   - PowerPoint: File, Save As, PDF.
   - Google Slides: File, Download, PDF document.
   - Slide pictures (JPG or PNG) work too.
9. **Your photos:** under **PPT, photos and videos**, press **Add photos** and choose from the phone's gallery, or take a photo. Tap a photo to show it on the projector, and Next moves to the next one. Photos stay until you delete them (up to 60), and a photo added on the phone shows through the laptop straight away. The announcements PPT can be uploaded from the phone the same way.
10. **Videos:** under **PPT, photos and videos**, press **Add video** on the laptop that is connected to the projector. The video stays on that laptop, so it plays smoothly with no upload and no size limit. Tap it to play on the projector, with sound through the laptop.
    - **⏸ Pause** and **⟲ Restart** appear on the right, with the time.
    - On the laptop, Space also pauses and plays, and ← restarts.
    - From the phone you can also play, pause and restart a video the laptop has.
    - Remove it with ✕ when you are done.
    - Videos made on the phone: send them to the laptop first, with WhatsApp Web, Google Drive or a cable.
11. **Sermon pictures:** tick "Also find pictures for stories" in the Listen box. When the preacher talks about someone like Albert Einstein, a place, a historic event or a story scene (a farmer in a field), the app finds photos and shows them on the laptop. Tap one to put it on the projector.
   - Photos come from Wikipedia and Wikimedia Commons. They're free to use, and the photographer's name shows small in the corner.
   - **✨ AI picture** makes a new picture with Gemini, for stories with no real photo.
   - You can also type a name or a scene yourself under Pictures.
   - It uses the church Gemini key saved in the Songbook, and it needs the internet.
12. **Timer:** choose the minutes, add words like "We begin in", then press Start.
13. **Settings:**
   - the 9 backgrounds (the Songbook themes plus Church),
   - the moving background on or off,
   - text size,
   - the song name in the corner,
   - the livestream strip.

**Keys:**

| Key | What it does |
|---|---|
| Space or → | Next slide. Page Down works too, so a presentation clicker works. |
| ← | Back |
| B | Blank screen |
| L | Church logo |
| T | Text off (keeps the background) |
| F | Open the projector screen |
| / | Search |
| 1 to 9 | Go to that slide |
| + and − | Bigger or smaller text |

**Using the phone:** open the same address on your phone and sign in. It controls the laptop's projector screen over the internet.
