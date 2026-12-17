# DCE Idea School Move Hub

A single-coordinator portal for planning the move. Public routes include /, /updates, /surveys and the permanent /feedback page. The two introductory articles and school facts live in src.jsx. Review those before launch. The three photographs in public/hero rotate every six seconds. Confirm publication permissions before launch.

## Local development

Use Node 24 and npm. Run `npm ci`, then `npm run build`. Set ADMIN_PASSWORD in the server environment to a unique random password of at least 16 characters. Run `npm start` and visit http://localhost:3000/admin. Without this setting the public site and response collection still work, but login is disabled. Rebuild after frontend edits and restart after server edits.

Run `npx playwright install chromium` once, then `npm test` after building. To use system Chromium instead, run `CHROMIUM=/usr/bin/chromium npm test`. Tests start an isolated server on port 31547 and use temporary data.

## Coordinator workflow

- Use Projects for plans and Meetings for dated agendas and notes. Organize uploaded files by library name and search by library or filename. Files are private downloads up to 25 MB each.
- Save an update or survey privately, then edit and check Publish to make it public. Copy the published page URL to share it. Uncheck Publish to close a survey. Existing answers keep the original questions, including after deletion of the survey.
- Surveys support 1–10 questions with optional section labels. Add or reorder short answers, paragraphs and single-choice questions and mark each required or optional. Students see one question at a time. Anyone with access to the site can respond repeatedly. No student identity is verified. Refresh the workspace to fetch new responses. Search Responses by survey, question or answer, or import a UTF-8 CSV with question headings and one row per response. Each import appends records. Delete responses separately as needed.

## Deploy on TrueNAS SCALE Electric Eel (24.10)

1. Merge the reviewed code to main. The GitHub Actions workflow tests pull requests and builds the image. On successful main pushes it publishes commit and main tags to ghcr.io/reimannlabs/ssa-idea-move. Enable Actions and package write permissions. Ensure the NAS can pull the package. For a private package configure read-only registry credentials for both the Apps service and the account running the update job.
2. Create a persistent dataset such as /mnt/tank/idea-move/data writable by UID and GID 1000. Restrict access and schedule protected snapshots. This holds move.db and files together. Stop the app before taking a file-level backup or restoring both together. Test restoration before launch.
3. Install a custom app via YAML named **idea-move** using [deploy/truenas.yaml](deploy/truenas.yaml). Change the host path and set ADMIN_PASSWORD in the NAS configuration only. Protect NAS configuration backups because they may contain that password. Use a single replica. The production session cookie requires HTTPS. Sessions expire after eight hours and reset on restart.
4. With cloudflared running on the host network, set the tunnel public hostname idea.reimannlabs.com to http://127.0.0.1:31080. A bridge-network tunnel needs a reachable private address instead, with the port binding adjusted and firewalled to that connector. Do not forward the port from the internet. Enforce HTTPS and bypass caching for the hostname. Use Cloudflare Access with MFA for **/admin**, **/api/admin*** and **/api/login**. Leave /api/public and /api/respond accessible. Confirm a signed-out visitor cannot get private files or admin data.
5. For automatic updates, store [deploy/update.sh](deploy/update.sh) on the NAS outside the app dataset, writable only by root. Verify the Compose labels with `docker ps --filter label=com.docker.compose.project=ix-idea-move` and confirm your installed middleware supports `app.redeploy`. Test the script manually first. Schedule a TrueNAS root cron job every 15 minutes using `flock -n /run/idea-move.lock /bin/sh /mnt/tank/idea-move/update.sh`, adjusting the script path. It pulls main and redeploys a running app only when the image ID differs. A redeploy interrupts sessions. For rollback pin the YAML image to a known good commit tag and redeploy. The job skips pinned images.

## Before collecting student input

Obtain district approval for hosting, consent, retention and deletion, including backups and Cloudflare logs. Use only non-identifying input. The app does not request names or store IPs with answers. Free text and imported files may still contain personal information. Responses are stored unencrypted by the app. Protect storage and backups accordingly. Set edge rate limits for login and responses and monitor disk usage. The server limits requests by connection address, which can be shared by everyone behind the tunnel. Review uploaded files before opening them.
