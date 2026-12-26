/* Read-only HOA single page app.
   Routes (hash based, so no server rewrite rules are needed on S3):
     #/                 home: paginated cards   (#/?page=2 for later pages)
                        search box filters title/summary/category (#/?q=parking)
     #/topic/<slug>     full content for one card
     #/about            about page (content/pages/about.md)
     #/faq              questions linking to topics (content/faq.json)
     #/contact          embedded Google Form, URL in content/site.json
*/
(function () {
  var PAGE_SIZE = 6;
  var app = document.getElementById("main");
  var site = { name: "HOA", tagline: "" };
  var topics = [];

  /* ---------- helpers ---------- */
  var esc = Markdown.esc;

  function fetchText(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(url + " " + r.status);
      return r.text();
    });
  }
  function fetchJson(url) { return fetchText(url).then(JSON.parse); }

  function fmtDate(iso) {
    var d = new Date(iso + "T12:00:00");
    if (isNaN(d)) return "";
    return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  }

  function parseHash() {
    var raw = location.hash.replace(/^#/, "") || "/";
    var parts = raw.split("?");
    var query = {};
    (parts[1] || "").split("&").forEach(function (kv) {
      if (!kv) return;
      var p = kv.split("=");
      query[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || "");
    });
    return { path: parts[0] || "/", query: query };
  }

  function setPage(title, navKey) {
    document.title = title ? title + " | " + site.name : site.name;
    document.querySelectorAll("[data-nav]").forEach(function (a) {
      if (a.dataset.nav === navKey) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    window.scrollTo(0, 0);
    var h1 = app.querySelector("h1");
    if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); }
  }

  function errorView(msg) {
    app.innerHTML = '<div class="notice"><h1>Something went wrong</h1><p>' + esc(msg) + '</p><p><a href="#/">Back to home</a></p></div>';
  }

  /* ---------- views ---------- */
  function cardsHtml(list) {
    return '<div class="grid">' + list.map(function (t) {
      return '<a class="card" href="#/topic/' + encodeURIComponent(t.slug) + '">' +
        '<div class="meta">' + (t.category ? '<span class="tag">' + esc(t.category) + "</span>" : "") +
        (t.date ? "<span>" + fmtDate(t.date) + "</span>" : "") + "</div>" +
        "<h2>" + esc(t.title) + "</h2>" +
        "<p>" + esc(t.summary || "") + "</p>" +
        '<span class="more">Read more →</span></a>';
    }).join("") + "</div>";
  }

  /* Every typed word must appear somewhere in the title, summary or category. */
  function searchTopics(q) {
    var words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return topics.filter(function (t) {
      var hay = [t.title, t.summary, t.category].join(" ").toLowerCase();
      return words.every(function (w) { return hay.indexOf(w) !== -1; });
    });
  }

  /* Fills the results area only, so the search box keeps focus while typing. */
  function renderResults(box, q, pageParam) {
    var status = document.getElementById("search-status");
    var clear = document.getElementById("search-clear");
    q = q.trim();
    clear.hidden = !q;

    if (q) {
      var hits = searchTopics(q);
      status.textContent = (hits.length === 0 ? "No topics match " :
        hits.length + (hits.length === 1 ? " topic matches " : " topics match ")) + "“" + q + "”";
      box.innerHTML = hits.length ? cardsHtml(hits)
        : '<div class="notice"><p>Try a different word, browse the <a href="#/faq">FAQ</a>, ' +
          'or <a href="#/contact">contact the board</a>.</p></div>';
      return;
    }

    status.textContent = "";
    var total = Math.max(1, Math.ceil(topics.length / PAGE_SIZE));
    var page = Math.min(total, Math.max(1, parseInt(pageParam, 10) || 1));
    box.innerHTML = cardsHtml(topics.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)) +
      (total > 1 ? pager(page, total) : "");
  }

  function homeView(query) {
    var q = query.q || "";
    // The site name and tagline live in the header; this h1 is for screen readers and focus.
    var html = '<h1 class="sr-only">' + esc(site.name) + " topics</h1>";

    html += '<form class="search" role="search">' +
      '<label for="search-input">Search topics</label>' +
      '<div class="search-row">' +
      '<input id="search-input" type="search" autocomplete="off" placeholder="e.g. parking, dues, pool" value="' + esc(q) + '">' +
      '<button type="button" id="search-clear" hidden>Clear</button></div>' +
      '<p id="search-status" class="search-status" aria-live="polite"></p></form>' +
      '<div id="results"></div>';

    app.innerHTML = html;
    var input = document.getElementById("search-input");
    var box = document.getElementById("results");

    function update() {
      var v = input.value.trim();
      // replaceState changes the URL without firing hashchange, so the view isn't rebuilt
      // and typing doesn't add a history entry per keystroke.
      history.replaceState(null, "", v ? "#/?q=" + encodeURIComponent(v) : "#/");
      renderResults(box, v, 1);
    }
    input.addEventListener("input", update);
    app.querySelector(".search").addEventListener("submit", function (e) { e.preventDefault(); });
    document.getElementById("search-clear").addEventListener("click", function () {
      input.value = "";
      update();
      input.focus();
    });

    renderResults(box, q, query.page);
    setPage("", "home");
  }

  function pageHref(n) { return n === 1 ? "#/" : "#/?page=" + n; }

  function pager(page, total) {
    var h = '<nav class="pager" aria-label="Pagination">';
    h += '<a href="' + pageHref(page - 1) + '"' + (page === 1 ? ' aria-disabled="true" tabindex="-1"' : "") + ">← Previous</a>";
    for (var n = 1; n <= total; n++) {
      h += '<a href="' + pageHref(n) + '"' + (n === page ? ' aria-current="page"' : "") + ' aria-label="Page ' + n + '">' + n + "</a>";
    }
    h += '<a href="' + pageHref(page + 1) + '"' + (page === total ? ' aria-disabled="true" tabindex="-1"' : "") + ">Next →</a></nav>";
    h += '<p class="pager-status">Page ' + page + " of " + total + " · " + topics.length + " topics</p>";
    return h;
  }

  function topicView(slug) {
    var meta = topics.find(function (t) { return t.slug === slug; });
    if (!meta) { errorView("We couldn't find that topic."); setPage("Not found", ""); return; }
    app.innerHTML = '<p class="loading">Loading…</p>';
    fetchText("content/topics/" + encodeURIComponent(slug) + ".md").then(function (text) {
      var fm = Markdown.parseFrontMatter(text);
      app.innerHTML = '<article class="article"><a class="back" href="#/">← All topics</a>' +
        '<div class="meta">' + (meta.category ? '<span class="tag">' + esc(meta.category) + "</span>" : "") +
        (meta.date ? "<span>Posted " + fmtDate(meta.date) + "</span>" : "") + "</div>" +
        "<h1>" + esc(meta.title) + '</h1><div class="prose">' + Markdown.render(fm.body) + "</div></article>";
      setPage(meta.title, "home");
    }).catch(function () { errorView("This topic could not be loaded. Please try again."); });
  }

  function aboutView() {
    app.innerHTML = '<p class="loading">Loading…</p>';
    fetchText("content/pages/about.md").then(function (text) {
      var fm = Markdown.parseFrontMatter(text);
      app.innerHTML = '<article class="article"><h1>' + esc(fm.data.title || "About") + '</h1><div class="prose">' +
        Markdown.render(fm.body) + "</div></article>";
      setPage("About", "about");
    }).catch(function () { errorView("The about page could not be loaded."); });
  }

  /* FAQ: questions from content/faq.json, each linking to a topic page.
     A question whose topic slug doesn't exist still links to #/topic/<slug> (the "not found" page). */
  function faqView() {
    app.innerHTML = '<p class="loading">Loading…</p>';
    fetchJson("content/faq.json").then(function (groups) {
      var html = '<article class="article"><h1>Frequently asked questions</h1>' +
        '<div class="prose"><p>Select a question to read the full answer.</p></div>';
      html += groups.map(function (g) {
        return '<section class="faq-group"><h2>' + esc(g.category || "") + '</h2><ul class="faq">' +
          (g.questions || []).map(function (item) {
            var meta = topics.find(function (t) { return t.slug === item.topic; });
            return '<li><a href="#/topic/' + encodeURIComponent(item.topic || "") + '">' +
              '<span class="q">' + esc(item.q) + "</span>" +
              (meta && meta.summary ? '<span class="summary">' + esc(meta.summary) + "</span>" : "") +
              "</a></li>";
          }).join("") + "</ul></section>";
      }).join("") + "</article>";
      app.innerHTML = html;
      setPage("FAQ", "faq");
    }).catch(function () { errorView("The FAQ could not be loaded."); });
  }

  function contactView() {
    var c = site.contact || {};
    var html = '<article class="article">'
    if (c.formUrl) {
      var openUrl = c.formUrl.replace(/([?&])embedded=true&?/, "$1").replace(/[?&]$/, "");
      html += '<iframe class="contact-form" src="' + esc(c.formUrl) + '" title="Contact the board form" loading="lazy">Loading…</iframe>' +
        '<p class="contact-fallback">Form not showing? <a href="' + esc(openUrl) + '" target="_blank" rel="noopener noreferrer">Open the form in a new tab</a>.</p>';
    }
    app.innerHTML = html + "</article>";
    setPage("Contact", "contact");
  }

  /* ---------- router ---------- */
  function route() {
    var r = parseHash();
    var m = /^\/topic\/(.+)$/.exec(r.path);
    if (r.path === "/") homeView(r.query);
    else if (m) topicView(decodeURIComponent(m[1]));
    else if (r.path === "/about") aboutView();
    else if (r.path === "/faq") faqView();
    else if (r.path === "/contact") contactView();
    else { errorView("That page doesn't exist."); setPage("Not found", ""); }
  }

  /* ---------- boot ---------- */
  Promise.all([fetchJson("content/site.json"), fetchJson("content/index.json")]).then(function (res) {
    site = res[0];
    topics = res[1];
    document.getElementById("brand").textContent = site.name;
    var tagline = document.getElementById("tagline");
    tagline.textContent = site.tagline || "";
    tagline.hidden = !site.tagline;
    document.getElementById("footer-text").textContent = site.footer || site.name;
    window.addEventListener("hashchange", route);
    route();
  }).catch(function (e) {
    errorView("The site content could not be loaded. If you are previewing locally, serve the folder with a web server instead of opening the file directly. (" + e.message + ")");
  });
})();
