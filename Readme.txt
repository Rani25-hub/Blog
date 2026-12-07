# NOCTRA — repaired frontend project

## Run with VS Code Live Server
1. Extract `NOCTRA_fixed_project.zip`.
2. Open the extracted `NOCTRA` folder in VS Code.
3. Install the **Live Server** extension if it is not already installed.
4. Right-click `index.html` and choose **Open with Live Server**.

No Node.js, Express, backend, or database is required for this static frontend demo.

## Repairs in this update
- Fixed a fatal JavaScript startup error caused by an undefined `upiUri` variable. That error stopped the rest of the website's event listeners from being registered.
- Made the announcement close control safe when the optional element is absent.
- Added delegated story-card click handling, so clicking anywhere on a story card opens the article, including stories added later through **Write a Blog**.
- Included author information in article search.
- Added oldest-first and most-liked sorting options.
- Made **Load more stories** reveal the next set of matching cards instead of only showing a toast.
- Kept the existing NOCTRA layout, styles, and vanilla HTML/CSS/JavaScript structure.

## Local demo limitations
Profiles, published stories, drafts, bookmarks, likes, comments, and reading history are browser-local demonstration data stored in `localStorage`. They do not sync across devices and are not secure authentication. Payment controls are demonstrations only; they do not verify or receive payments.

## Quick verification
- `script.js` passes `node --check` (JavaScript syntax validation).
- ZIP archive integrity was checked.
- Article opening is wired through a delegated click handler for both original and dynamically added story cards.

A complete interactive browser test across all screen sizes has not been run in this environment. Please check the site in Live Server before presenting it as fully tested.


## Additional editorial stories
Six new fully readable sample articles have been added to the Latest stories section: The quiet power of a morning routine; Why reading still matters in a fast world; Clean energy and the next great transition; A beginner's guide to looking at the stars; Learning to think clearly in the age of AI; and Photography: finding stories in ordinary places. They are included in search, category filtering, sorting, bookmarks, reading history, and the Load more stories list.


Story update: 8 additional original editorial demo stories were added. Story image numbering is recalculated from the live story order so it remains sequential after sorting and filtering.

Latest update: added 8 original editorial stories, clean sequential story numbering, and working external Instagram, YouTube, and LinkedIn footer links. Instagram opens the supplied profile; YouTube and LinkedIn open their main websites.
