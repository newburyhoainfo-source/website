# Newbury Pointe HOA site

A read-only single page app. Plain HTML, CSS and JavaScript with no build step and no dependencies, apart from Google Fonts loaded from the browser.

## Structure

```
index.html            page shell and top nav (Home, About, FAQ, Contact); bump the ?v= number on the CSS/JS links whenever those files change
styles.css            all styling, light and dark
markdown.js           small markdown renderer
app.js                hash router, paginated cards, topic, about, FAQ and contact views
build-index.js        builds content/index.json from topic front matter
content/
  site.json           site name, tagline, footer, contact intro, contact form URL
  index.json          generated list of topics (do not edit by hand)
  faq.json            FAQ questions, each linking to a topic
  pages/about.md      About page
  topics/*.md         one markdown file per card
```

## Routes

| URL | View |
| --- | --- |
| `#/` and `#/?page=2` | Paginated card grid (6 per page; change `PAGE_SIZE` in `app.js`) |
| `#/topic/<file-name>` | Full content for one card |
| `#/about` | About page |
| `#/faq` | FAQ questions grouped by category, each linking to a topic |
| `#/contact` | Embedded Google Form for messaging the board |

Hash routes mean S3 and CloudFront need no rewrite rules.

## Adding a topic

1. Create `content/topics/my-topic.md`:

   ```
   ---
   title: My topic
   summary: One sentence shown on the card.
   category: Rules
   date: 2027-01-15
   ---

   Markdown content here.
   ```

2. Run `node build-index.js`.
3. Deploy.

Supported markdown: headings (`#` to `###`), paragraphs, **bold**, *italic*, `code`, links, bullet and numbered lists, blockquotes, horizontal rules and pipe tables.

## Adding an FAQ question

Edit `content/faq.json`. Each question names the topic file (without `.md`) that answers it:

```json
{ "q": "How much are the 2027 annual dues?", "topic": "annual-dues-2027" }
```

Questions sit inside a category group, and several questions can point to the same topic. The topic's summary is shown under the question. If `topic` doesn't match a file in `content/topics/`, the link goes to a "not found" page, and `node build-index.js` prints a warning.

## Preview locally

```
python3 -m http.server 8000
```

Open http://localhost:8000. Opening `index.html` directly will not work because the site loads its content with `fetch`.

## Deploy to S3

```
node build-index.js
aws s3 sync . s3://YOUR-BUCKET --delete \
  --exclude ".git/*" --exclude "README.md" --exclude "build-index.js"
aws cloudfront create-invalidation --distribution-id YOUR_DISTRIBUTION_ID --paths "/*"
```

## Sample content

All names, amounts, dates and email addresses are placeholders. Replace `content/site.json`, `content/pages/about.md` and the files in `content/topics/` with your association's real information.
