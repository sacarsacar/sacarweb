# Updating the portfolios

For Sakar, and for any AI assistant working on the sites. Follow this every time something changes: a new app, a new CV,
a new job, a new note.

## How it fits together

```
sacarweb/src/data/*.json   ← the only place where content is edited
        │
        ├── npm run build  → sakarchaulagain.com.np   playground: 3D shelf, browser games, packages, early work, notes
        └── npm run sync   → ../sakar_website         → www.sakarc.com.np   portfolio: a page for every app, work history
```

- Both repos sit next to each other in one folder. Never edit `projects.json`, `profile.json` or `public/assets/projects/`
  in `sakar_website`: the next sync overwrites them.
- **Each text lives on one site.** App pages and the work history in detail: sakarc.com.np. Notes and experiments:
  sakarchaulagain.com.np. The same text on both makes them compete with each other in search.

## Every update, start to finish

1. In both repos: `git switch main && git pull && git switch -c content/<what>`.
2. Change the content (recipes below).
3. In `sacarweb`: `npm run check:stores`, then `npm run sync` (it runs `verify` first), then `npm run build`.
4. In `sakar_website`: `npm run build`.
5. Check both builds as a search engine sees them:
   ```bash
   # sacarweb                                          # sakar_website
   npm run preview &                                   npx next start -p 3000 &
   npm run check:seo -- http://localhost:4173          # from sacarweb: npm run check:seo -- http://localhost:3000
   ```
   And look at the changed pages: phone (390 px) and desktop, light and dark. Nothing may scroll sideways or be cut off.
6. Commit, push the branch, open a pull request in each repo. **Merging to `main` puts it live**, so that is the owner's step.
   Merge `sakar_website` first: `sacarweb` links to its pages.
7. After it is live: `npm run check:seo -- https://www.sakarc.com.np` and `-- https://sakarchaulagain.com.np`. For a new page,
   open Search Console → URL inspection → paste its address → **Request indexing**.

## Recipes

### A new app on Google Play

```bash
npm run check:stores                                    # lists live apps that are missing here
npm run add-app -- com.himalayancodeworks.example       # or the Google Play link
```

`add-app` fills in what the listing proves: name, link, publisher, category, privacy policy, screenshots. The entry starts as a
placeholder ("Case study soon", no page of its own). Then, in `src/data/projects.json`:

| Field | What to write |
|---|---|
| `category` | Two or three words: "Task manager" |
| `context` | `personal`, or `work` if it was built at a job (then add its id to that role's `projects` in `experience.json`). Remove `contextAssumed` |
| `kind` | `"game"` for games. Leave it out for apps |
| `frontend`, `backend` | Short keys as in the other entries: `flutter`, `dart`, `bloc`, `hive` … |
| `summary` | Two or three sentences. **Start with what the app is and does**: the first 155 characters are its description in search results |
| `details` | Headings (under 44 characters, no full stop) followed by paragraphs. At least 100 words, or it gets no page |
| `featured` | `true` puts it on the 3D shelf here and among the first six on sakarc.com.np's home page. Keep it to the best ones |
| `placeholder` | Remove it once the text is there |

The text comes from the app's own document or code, never from guessing. Order in the file is the order on the sites.
Last, `node scripts/brand-assets.mjs` updates the numbers on the share image.

### An app that isn't on Google Play (web, package, in progress)

Copy a similar entry and change it. A `live` address also needs `node scripts/shoot-sites.mjs <id>`. Screenshots by hand: see
the README, "How to add or edit a project".

### An app changed

Edit the text and set `"updated": "YYYY-MM-DD"`. The date is shown on the page and in the sitemap, so set it only when the
text really changed. If the name, category or privacy policy changed on Google Play: `npm run check:stores -- --write`.

### An app was taken down

`check:stores` reports the link as dead. Remove the link (`play`, `appStore` …) and any "live on …" in the text. Keep the
entry: the work was done, and the page's address stays valid.

### Addresses

A page's address is `/projects/<slug>`, from `slug` or else `id`. **Never change it once it is live**: links and search
results point to it. If it has to change, add a redirect in `sakar_website/next.config.mjs` in the same pull request.

### A new CV

Replace `public/cv.pdf`, keeping the name, and run `npm run sync`; both sites use it. First check that the file has no phone
number, no home address and no self-rated skill levels, and that jobs and dates match `experience.json`.

### A new job, or a job ends

`src/data/experience.json`, newest first. `"Mon YYYY — Present"` marks the current one. `highlights` are shown on sakarc.com.np
only. The sentence about the current job in the About text is in `scripts/export-projects.mjs`, under `about`.

### A note or tutorial

Copy `content/notes/_template.md` to `content/notes/<address>.md` and write. The build makes the page, the list at `/notes/`, the
sitemap entry and the link in the footer. Files that start with `_` stay unpublished.

### A technology or an everyday tool

Technologies come from the projects: put the key into a project's `frontend` or `backend`, and both sites count it by themselves.
Tools that no project lists (Git, Xcode …) are in `src/data/skills.json`. A new one shows its first letter until it gets an icon:
`src/data/icons.js` here, `STACK_ICONS` in `src/data/projects.tsx` of `sakar_website`.

### Name, e-mail, social links

`profile` in `src/data/shared.js`, and `src/data/socials.json`. They feed both sites and their structured data.
The public e-mail address only forwards (Cloudflare → `sakarc.com.np` → Email Routing). Never write the private inbox into this
repository.
Both contact forms deliver through our own Cloudflare Worker in `contact-form/`. The private inbox is a secret there: `npm run form:inbox`
changes it, `npm run form:deploy` puts a new version online. After a change, send yourself a message through both forms.

## Rules for the text

1. **Only facts that can be checked**: the store listing, the code, the app's document. No downloads, ratings, users, revenue or
   percentages unless there is a source. If a fact is missing, leave it out and ask.
2. **Say who made it.** Built at a job → `context: "work"` and the employer is named. Not "I built" when a team did.
3. Nothing confidential about an employer or client, no keys, no private repos as links (visitors get a 404).
4. No "open to work", "hire me" or similar. No skill percentages, levels or stars.
5. Plain words first, technology second. No lists of keywords.
6. No page without content. A short real page is fine; an empty one stays a placeholder.

## Once a month (10 minutes)

- `npm run check:stores`: dead links, changed names, missing apps.
- `npm run check:seo` on both live sites.
- Search Console, both sites: Pages (anything newly "Not indexed"?), Performance (searches with the name and the app names).
- Send yourself a message through both contact forms.
- `npm audit` in both repos. In `sakar_website`, never upgrade the Spline packages (see its README).

## If something goes wrong after a merge

- **sakarc.com.np**: Vercel → project → Deployments → the last good one → **Instant Rollback**. Then revert the merge on GitHub.
- **sakarchaulagain.com.np**: on GitHub, open the merged pull request → **Revert** → merge that. The site is rebuilt in a few minutes.
