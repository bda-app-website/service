# Prarthana Bhavan Gallery: setup

Do this on the laptop, once.

1. **Cloudflare > R2:** create a private bucket named exactly `church-gallery`, storage class Standard.
2. **GitHub:** create a private repo named `gallery`. Add everything from this zip. The front page of the repo must show `functions`, `public`, `worker.js` and `wrangler.jsonc`.
3. **Cloudflare > Workers & Pages > Create application > continue with GitHub:** choose the `gallery` repo. Project name: `gallery`. Build command: leave empty. Deploy command: `npx wrangler deploy`. Deploy. The storage connects by itself.
4. **Settings > Domains & Routes:** add the custom domain `gallery.prarthanabhavan.com`.

## First use

1. Open gallery.prarthanabhavan.com and tap the logo 5 times quickly. Enter the 4-digit admin PIN. To change the PIN, edit the ADMIN_PIN line in `worker.js` on GitHub. Keep the repo private.
2. Add your own photos and videos first.
3. Set when each item started. Either open "Folders and times" and type the times, or open the first photo or video of an item and tap "A folder starts here". Remove any folder you do not need.
4. Tap "Share album link" and send it to the church group. Always share this link, because the plain address does not open the gallery.

## A new event

1. Open the admin and tap "New album". Type the name and date, then Save. Folders are optional.
2. Tap "Share album link" and send it to the group. That link opens only that album.

## Good to know

- Sorting starts once the folders have times. Files with no time inside them, such as those forwarded on WhatsApp, go to "Not sorted yet". Use Select, then Move.
- Each album has its own link. "Change link" stops the old link for that album at once.
- "Delete album" appears only when the album is empty.
- Deleting is permanent. Only the admin can delete or move files.
- Uploads stop at 9 GB in total, for all albums together, to stay within Cloudflare's free 10 GB. To allow more, add a variable `MAX_TOTAL_GB`. Storage above 10 GB is charged.
