# DCE Idea School Move Hub

A portal with a coordinator and invited space planners for planning the move. Public routes include /, /updates, /surveys and the permanent /feedback page. Only updates published in the coordinator workspace appear on the site. Use Site settings to edit the homepage facts and the author profile displayed on updates. The three photographs in public/hero rotate every six seconds. Confirm publication permissions before launch.

## Local development

Use Node 24 and npm. Run `npm ci`, then `npm run build`. Set ADMIN_PASSWORD in the server environment to a unique random password of at least 16 characters. Run `npm start` and visit http://localhost:3000/admin. Without this setting the public site and response collection still work, but coordinator login is disabled. Rebuild after frontend edits and restart after server edits.

Run `npx playwright install chromium` once, then `npm test` after building. To use system Chromium instead, run `CHROMIUM=/usr/bin/chromium npm test`. Tests start isolated servers on ports 31547 and 31548 and use temporary data.

## Coordinator workflow

- Use Projects for plans and Meetings for dated agendas and notes. Organize uploaded files by library name and search by library or filename. Files are private downloads up to 25 MB each.
- In Projects, add boards and move tasks by dragging or changing status. Share task titles and statuses or a gallery separately per board on /projects. Sharing reveals the project and board names. Notes, due dates and assignees stay private. Upload up to six new images per save (JPEG, PNG or WebP, 5 MiB each). New gallery uploads are converted to WebP on the server. Older originals are unchanged and may include metadata.
- Save an update or survey privately, then edit and check Publish to make it public. Copy the published page URL to share it. Uncheck Publish to close a survey. Existing answers keep the original questions, including after deletion of the survey.
- Surveys support 1–10 questions with optional section labels. Add or reorder short answers, paragraphs, single choice, multiple choice with selection limits, scales, rankings and grids and mark each required or optional. Students see one question at a time. Use the icon picker to search Font Awesome by name. An optional four-digit code gates submission only. Questions remain visible and repeat submissions are possible. No student identity is verified. Refresh the workspace to fetch new responses. Search Responses by survey, question or answer, or import a UTF-8 CSV with question headings and one row per response. Each import appends records. Delete responses separately as needed.

## Deploy on TrueNAS SCALE Electric Eel (24.10)

1. Check the [release workflow](https://github.com/ReimannLabs/ssa-idea-move/actions/workflows/image.yml) for a successful main run. The GitHub Actions workflow tests pull requests and builds the image. On successful main pushes it publishes commit and main tags to ghcr.io/reimannlabs/ssa-idea-move. Enable Actions and package write permissions. Ensure the NAS can pull the package. For a private package configure read-only registry credentials for both the Apps service and the account running the update job.
2. Create a persistent dataset such as /mnt/tank/idea-move/data writable by UID and GID 1000. Restrict access and schedule protected snapshots. This holds move.db and files together. Stop the app before taking a file-level backup or restoring both together. Test restoration before launch.
3. Install a custom app via YAML named **idea-move** using [deploy/truenas.yaml](deploy/truenas.yaml). Change the host path and set ADMIN_PASSWORD in the NAS configuration only. Protect NAS configuration backups because they may contain that password. Use a single replica. The production session cookie requires HTTPS. Sessions expire after eight hours and reset on restart.
4. With cloudflared running on the host network, set the tunnel public hostname idea.reimannlabs.com to http://127.0.0.1:31080. A bridge-network tunnel needs a reachable private address instead, with the port binding adjusted and firewalled to that connector. Do not forward the port from the internet. Enforce HTTPS and bypass caching for the hostname. Use Cloudflare Access with MFA for **/admin**, **/api/admin*** and **/api/login**. Leave /api/public and /api/respond accessible. Confirm a signed-out visitor cannot get private files or admin data.
5. For automatic updates, store [deploy/update.sh](deploy/update.sh) on the NAS outside the app dataset, writable only by root. Verify the Compose labels with `docker ps --filter label=com.docker.compose.project=ix-idea-move` and confirm your installed middleware supports `app.redeploy`. Test the script manually first. Schedule a TrueNAS root cron job every 15 minutes using `flock -n /run/idea-move.lock /bin/sh /mnt/tank/idea-move/update.sh`, adjusting the script path. It pulls main and redeploys a running app only when the image ID differs. The updater checks the new image and container health for up to 90 seconds. Configure cron failure notifications. A redeploy interrupts sessions. For rollback pin the YAML image to a known good commit tag and redeploy. The job skips pinned images.

### How updates reach the NAS

After setup, app changes published to main trigger automated tests, a Docker build and a container smoke test. Only passing releases advance the main tag. TrueNAS polls the registry and redeploys a changed image without a Git checkout, inbound webhook or Docker socket in the app. Stopped apps and pinned versions stay untouched. An unavailable registry leaves the running container alone. A failed deployment reports an error and requires investigation. No automatic database rollback occurs.

Content edits, surveys and uploads already save to the NAS without Git. Changes to the NAS configuration, cron script, secrets or dataset permissions are separate host operations. Never automatically run a root script fetched from a changing remote branch.

## Before collecting student input

Obtain district approval for hosting, consent, retention and deletion, including backups and Cloudflare logs. Use only non-identifying input. The app does not request names or store IPs with answers. Free text and imported files may still contain personal information. Responses are stored unencrypted by the app. Protect storage and backups accordingly. Set edge rate limits for login and responses and monitor disk usage. The server limits requests by connection address, which can be shared by everyone behind the tunnel. Review uploaded files before opening them.

## Review survey data

Sign in at /admin and choose Surveys, then **Review data**. Responses also has a review link for each survey, general feedback and CSV import. New imports stay separate even if filenames match. Older imports with the same filename and headings share a group.

- **Charts** shows counts and percentages for choice questions, scales, ranking positions and grid rows. Multiple selections can total over 100%. The denominator is the number of answers matching current options. Skips and retired options remain visible in the table. The app matches answers by question wording and occurrence, so start a new survey if you change a question's meaning.
- **Response table** shows one row per submission, newest first. Refresh the panel before exporting to include new arrivals.
- **Export CSV** downloads the current group with question headings. The file omits database IDs and timestamps. It quotes cells and prefixes potential spreadsheet formulas with an apostrophe. Review comments for identifying information. Only use a district-approved AI service and treat the responses as untrusted text. The app sends nothing to an AI provider.

## Show a survey on a TV

1. Open the portal at https://idea.reimannlabs.com once deployed. The QR code uses the current site address. A localhost code won't work on student phones.
2. Publish a survey. In Surveys, select **Live view**. The new tab requires a coordinator session. Students scan the public survey link without signing in.
3. Select a chartable question, ranking position or grid row or **QR code only**. Written answers stay private. The display includes all submissions for the survey, including previous sessions. Use a new survey to start at zero. Keep choices short for TV viewing.
4. Choose Fullscreen if supported. On your Apple device, open Control Center, choose Screen Mirroring and select the AirPlay receiver. Hide notifications and stop mirroring before switching back to private pages.
5. Results refresh about every two seconds. If the survey closes, the session expires or the connection fails, the display hides results. Close the tab when finished.

## Floorplans

Open **Floorplans** in the coordinator sidebar or go to `/admin#new-space`. Import the private .layout file once. The file is compressed JSON, so treat it as a private drawing. The server stores the plan in SQLite on the NAS. Keep the file and backups outside the public repository.

Drag to orbit, pinch to zoom, or use the zoom and reset buttons. Highlights persist between views. The plan works without WebGL. Dimensions, wall heights, materials and door swings are illustrative.


## Publishing and organizing work

- **Site settings** controls the current author byline on all updates, including earlier posts. The sign-in page cycles through eight approved photos every two seconds. Reduced motion pauses autoplay.
- **Pages** supports headings, text, images, links and dividers. Drag the block handle or use its arrows to reorder. Choose a width in quarter-page increments. Preview, select header or footer placement, and publish. Unpublishing hides the page and its images unless another published record references them.
- **Projects** lets you pin surveys, documents and boards privately. Open any board in full screen. Removing an occupied column asks before moving tasks to the first remaining column. Existing boards keep their original three columns until edited. Shared task lists show column names.
- **Documents** stores rich text in SQLite. The searchable catalog uses Google Fonts metadata from @expo-google-fonts/font-directory 0.4.95. First use downloads the regular or first available face from fonts.gstatic.com on the server. SQLite caches it across restarts. The browser uses only the signed-in app endpoint. Bold and italic may be synthesized.
- **Images** in new uploads are optimized as WebP on the server. Keep original source files separately. Profile and question images use a square crop. Banners keep their aspect ratio. Transfer percentages for batches are estimated from file sizes. Compression uses processing stages. Uploaded images remain private until referenced by published content. Protect the database and its backups.

## Floorplans · Planner revamp

In **Floorplans**, select a room and change a single wall or all its walls. Add furniture and position it in either view, or enter coordinates and rotation in either view. Dimensions use feet. The gold ceiling drop represents one power connection per center pair or four-cubicle block. Furniture sizes, colors, clearances and electrical connections are conceptual. Placement does not check collisions, building codes or available power.

Wall TVs, pegboards and counters stay on a solid classroom wall, including when grid snapping is off. Use **Mounted wall** to change sides. **Stretch to fit wall** sizes a counter to its uninterrupted wall segment, allowing for trim. Set wall TV diagonals from 24 to 80 inches. Both rolling and mounted TVs accept images. Publishing a design makes its screen images public.

Use **Connected pairs** on either two-desk cubicle to build a single row of up to eight pairs. Select **Desk surface** to equip each workspace separately. Furniture and accessories are illustrative and may overlap. Check clearances in both views.

Choose a bench, wall counter or pegboard and adjust **Width** in Properties. Bench posts repeat every six feet or less. The advisor desk is 8 × 8 ft with a 5½ ft rear partition and 3½ ft left partition.

Select a workbench, team table, student desk or counter before adding the X1C or Glowforge. With no compatible surface selected, the planner adds a new bench. Equipment moves with its surface. Use **Position on surface** to slide the group and the × beside each machine to remove it. Models approximate equipment footprints. Verify exact dimensions, ventilation, safety clearances and utility requirements separately.

**Space project** switches between layouts of the same building. Each existing design file becomes one project with all its versions. The editor returns to the latest version of the project you last used in this browser tab. Use **New project** for a blank layout or **Duplicate project** for a private copy of the version on screen. Renaming a project leaves version titles intact. Deleting it permanently removes its history and public proposals after confirmation. The shared building layout and other projects remain available.

**Asset tracker** in the right sidebar counts the whole design, including mounted equipment and desk accessories. Connected rows count by pair. The student workstation total counts desk and cubicle positions separately from the asset count.

**Assets** previews each item after a two-second hover, then immediately for subsequent items. Pick a room along the bottom before adding objects. Use the right panel for properties and placement. The keyboard button lists shortcuts including R to rotate, arrows to move, Delete to remove and Ctrl or Cmd with Z to undo.

Filter **Assets** by category or search within the current category. Shift-click items in either view, or turn on **Multi-select** and tap items to toggle them. Use Ctrl/Cmd+A to select all assets across rooms. Ctrl/Cmd+D duplicates the selection in one undoable step and selects the copies. Turn off Multi-select to drag the group, or nudge it with the arrow keys. Wall fixtures stay on a solid wall. Escape clears the selection.

**All walls** applies the room color to the walls, corners, window surrounds and trim. Glass retains a blue tint. Shared walls show each room’s finish on its own side.

After three idle seconds, autosave creates a private version. **Save** creates one immediately. **Versions** lists the current project’s snapshots. Opening an older version and saving it creates another version in that same project. Pending edits save before switching. Publishing a version exposes its entire floor plan and dimensions at /designs. Confirm school permission first. Later revisions remain private until published individually. Unpublish any version from its saved view. No school drawing is included with the software.

**Pages** opens a full-screen editor. Drag or click an element on the left, select it on the page, and use Properties to change it. Preview hides the controls. **Documents** supports formatted text, tables, images, links, checklists, find and replace, keyboard shortcuts and browser printing. Save with Publish selected to list a document on /documents. Uncheck and save to withdraw it.

## Usage and policies

Site settings reports 30 UTC days starting at installation. Public page loads and the admin route report visible time at 30-second intervals and when hidden. Counts include repeat loads and can miss blocked scripts or closed tabs. Request counts include API calls, assets and errors reaching the app. Storage measures the app data directory files and uploaded files, excluding snapshots and backups. Daily samples update hourly and on dashboard loads. Usage estimates browsers with rotating random local storage keys (30 days, sessions renew after 30 minutes idle, skipped with GPC or DNT). Hashed keys and timing are separate from pages, accounts and surveys. Activity includes member sign-ins and editor time, room changes and aggregate sharing events. Only the coordinator can see reports. No IPs, form text or query strings are stored by these metrics. Review /privacy and /terms with the school against actual hosting practices, consent, retention, exports and access.

### Furniture placement

Drag an item in either view. In 3D, drag empty space to orbit. Set **Grid** to 3 inches, 6 inches, 1 foot (default), 2 feet or Off. **Snap to walls** aligns the back of the item with a nearby solid wall long enough to fit it. Wall contact takes priority over grid spacing. Hold Alt during a drag to bypass both guides. For exact placement, edit coordinates directly. **Snap selected** reapplies the guides to one item. Changing guides leaves existing furniture in place. Save a version to keep the positions. Public views hide the guides and disable editing.

## Planner accounts

Sign in at `/admin` with the coordinator password and a blank username or `admin`. In **Accounts**, create a username and send the one-time setup link privately. Anyone with the link can claim that account for seven days or until it is used. The recipient sets a password of at least 12 characters and subsequently signs in with their username and password. Resetting a password invalidates current sessions and issues a fresh link. Disabling an account blocks access and retains its projects.

Planners can see the imported building plan and manage their own projects. Existing projects belong to the coordinator. Every new save starts private. In **Versions**, owners can share a snapshot with all signed-in users or request public review independently. **Shared spaces** lets the coordinator preview requests, approve or decline them and withdraw published versions. Grant publishing access in **Accounts** to allow a planner to publish their own versions directly. Revoking permission or disabling the account leaves already published versions online until withdrawn.

### Room renders

In Floorplans, select **Render** beside Save in either editor view. Choose the whole layout or a room, then pick a camera preset or adjust rotation and elevation. Individual rooms include furniture whose centers lie inside the room. Hide near walls for a cutaway view. Download a 16:9 PNG at 720p, 1080p or 4K. The preview and image use the current layout, including unsaved changes. Rendering does not publish a version or upload the PNG.

Rendering requires WebGL 2. The browser chooses the graphics device. For Firefox on Apple silicon, keep hardware acceleration enabled in Settings → General → Performance. Check WebGL 2 in about:support if preview fails.

## Site files and render materials

**Files → Library** shows private file uploads. **All site files** also includes gallery photos, the imported building plan, profile pictures, survey, document and page images, TV images and unattached media. Only coordinators can access the inventory. This includes TV images from private versions and the corresponding project and version labels. Select a file to see all its locations. Library files can be deleted here. Manage embedded images in their source editors. CSV response imports retain the parsed answers, not the original file. Client-side PNG exports stay on the user's device.

In **Render**, choose a wall and floor finish for the selected room or whole layout. The choices apply to this render session. Painted cinderblock uses nominal 8 × 16 inch units and preserves the wall paint. The editor stays flat shaded. Preview maps are 512 px. Export loads 4096 px maps for the selected materials, then releases them.

The satin metal grain and staggered mortar joints are generated patterns. The other grayscale maps in public/finishes are adapted from Poly Haven [CC0](https://polyhaven.com/license) photographs.

- [White Oak Veneer](https://polyhaven.com/a/white_oak_veneer) by Jenelle van Heerden
- [Denim Fabric 05](https://polyhaven.com/a/denim_fabric_05) by colormass and Rico Cilliers
- [Concrete Block Wall](https://polyhaven.com/a/concrete_block_wall) by Charlotte Baglioni and [Grey Plaster 02](https://polyhaven.com/a/grey_plaster_02) by Rob Tuytel
- [Terrazzo Tiles](https://polyhaven.com/a/terrazzo_tiles) by Amal Kumar, [Dirty Carpet](https://polyhaven.com/a/dirty_carpet) by Rohit Seervi and [Laminate Floor 02](https://polyhaven.com/a/laminate_floor_02) by Charlotte Baglioni and Dario Barresi

## Floorplan inventory

**Assets → Owned** lists the school inventory. **Purchased** holds the other catalog items. Quantities are calculated independently for the current layout across all rooms, including equipment on work surfaces. Existing grey rolling tables count toward the 35 owned. Exceeding stock shows an overage and still allows placement. **Asset tracker** shows placed counts.

The countertop drawer chest has estimated dimensions of 26.5 × 12 × 14 inches. Select a supporting surface before adding it or the planner will include a warehouse workbench. Table adjustment starts at an assumed 24 inches and tops out at the specified 36 inches. The two interior shelf heights move together by up to five inches in either direction.

**Additional costs** in Properties covers the whole layout. In Asset tracker it follows the room selection. The Yamaha Arius costs $1,100 per piano. Only items with a listed price contribute to totals. Add future quotes to `prices` in `owned.js` using integer cents per unit.

**Music & media** includes the piano under Purchased and the iMac, RØDECaster Pro, RGB panel and softbox under Owned. Select a work surface before adding an iMac or mixer to it. Without a surface selected, the editor adds a supporting desk. Both lights use an estimated 26-inch tripod footprint and an adjustable overall height of 48–96 inches. The softbox lamp housing is estimated.

## Floorplan (Experimental)

Sign in as coordinator and open **Floorplans → Floorplan (Experimental)** or `/admin#experimental`. The library works before the Idea layout is imported.

1. Choose **New building** or customize the starter. Drag rectangular spaces on the 120 × 80 ft site. The grid marks five feet and movement snaps to one foot. Set exact dimensions, floor finishes and wall styles in the inspector.
2. Click a wall with the Door or Window tool. A shared wall needs only one opening. Offsets run clockwise from each wall’s starting corner.
3. Add or copy floors. Each building supports up to ten floors, each with 1–26 spaces. **3D preview** shows the stacked exterior and individual interiors. Stairs are illustrative furniture.
4. Save to the library, open **Designs**, and create a design. Use the floor selector below the canvas. Each save includes all floors. Stock totals cover the building. Renders use the current floor or selected room.
5. Use **Edit a copy** for structural revisions. Existing designs retain their layout. Remove design projects before deleting a building.

The library uses separate SQLite tables in the existing app data volume. It has no member or public proposal routes. A render image becomes public only if the coordinator explicitly shares its link. The planning model does not evaluate structural support, accessibility or code compliance.

### Building creator controls

The left sidebar holds drawing tools and the space list. Select a space or cutout to change its properties on the right. On small screens, open **Tools** or **Properties** from the toolbar.

- Use **V** for Select. Shift-click to add or remove spaces, or use **Multi-select**. Ctrl/⌘ A selects every space on the current floor.
- Press **M** to merge connected spaces. The first selection supplies the name and finishes. The outer shape and exterior openings remain. Shared partitions disappear. L-shaped rooms are supported. Enclosed gaps and disconnected spaces cannot merge.
- Use Delete or Backspace to remove a selection, Escape to clear it, Ctrl/⌘ Z to undo and Ctrl/⌘ Shift Z to redo. Ctrl/⌘ S saves to the library.
- Choose **Cutout** above the ground floor. Drag a rectangle at least 2 × 2 ft over one room below. Leave 1 ft of clearance from walls and other cutouts. The 3D view adds railings. Align cutouts on successive floors to create a taller opening. Preview the upper floor to look down through it.

### Doors, windows and open passages

Use **Door**, **Window** or **Opening** in the experimental building creator, choose **Place on wall**, then click a wall. An opening is a full-height passage without a frame. Click an existing opening on the plan to change its type, wall, width and position. Delete removes the selected opening.

**Alignment** can keep the opening at either end or center it at 25%, 50% or 75% of the wall as dimensions change. The position slider and offset field switch to manual placement. Offsets run clockwise from the indicated end of each wall. Shared walls need only one opening. Merging rooms preserves exterior positions as manual offsets.

Hinged doors can swing into or out of the named room. Single doors also have a hinge side. Double doors hinge on both sides. Sliding glass doors use a slide direction. Check clearances in the preview before using a design for planning.
