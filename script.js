(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const storage = {
    get(key, fallback) { try { const value = localStorage.getItem(key); return value === null ? fallback : JSON.parse(value); } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
  };

  const html = document.documentElement;
  const toast = $("#toast");
  let toastTimer;
  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  }
  function openDialog(dialog) { if (dialog && !dialog.open) dialog.showModal(); }
  function closeDialog(dialog) { if (dialog?.open) dialog.close(); }
  function showNotice(title, body) {
    $("#notice-title").textContent = title;
    $("#notice-body").textContent = body;
    openDialog($("#notice-modal"));
  }

  // Theme: every component uses CSS variables, so one attribute transforms the whole site.
  const savedTheme = storage.get("noctra-theme", "dark");
  setTheme(savedTheme, false);
  function setTheme(theme, save = true) {
    const next = theme === "light" ? "light" : "dark";
    html.dataset.theme = next;
    $("#theme-toggle").setAttribute("aria-label", next === "dark" ? "Switch to light mode" : "Switch to dark mode");
    $("#theme-toggle").title = next === "dark" ? "Switch to light mode" : "Switch to dark mode";
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = next === "dark" ? "#090a0d" : "#f1f2f4";
    if (save) storage.set("noctra-theme", next);
  }
  $("#theme-toggle").addEventListener("click", () => {
    setTheme(html.dataset.theme === "dark" ? "light" : "dark");
    showToast(`${html.dataset.theme === "dark" ? "Dark" : "Light"} theme enabled`);
  });

  // Carousel with manual controls and pause/play.
  const slides = $$(".hero-slide");
  const dots = $$(".carousel-dot");
  let currentSlide = 0;
  let carouselPaused = false;
  let carouselTimer;
  function goToSlide(index) {
    currentSlide = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => slide.classList.toggle("active", i === currentSlide));
    dots.forEach((dot, i) => dot.classList.toggle("active", i === currentSlide));
  }
  function startCarousel() {
    clearInterval(carouselTimer);
    if (!carouselPaused && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      carouselTimer = setInterval(() => goToSlide(currentSlide + 1), 6500);
    }
  }
  $("#hero-prev").addEventListener("click", () => { goToSlide(currentSlide - 1); startCarousel(); });
  $("#hero-next").addEventListener("click", () => { goToSlide(currentSlide + 1); startCarousel(); });
  dots.forEach(dot => dot.addEventListener("click", () => { goToSlide(Number(dot.dataset.goSlide)); startCarousel(); }));
  $("#carousel-play").addEventListener("click", () => {
    carouselPaused = !carouselPaused;
    $("#carousel-play").textContent = carouselPaused ? "▶" : "Ⅱ";
    $("#carousel-play").setAttribute("aria-label", carouselPaused ? "Play carousel" : "Pause carousel");
    startCarousel();
  });
  startCarousel();

  // Mobile navigation.
  const nav = $("#main-nav");
  $("#mobile-menu-toggle").addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    $("#mobile-menu-toggle").setAttribute("aria-expanded", String(open));
    $(".left-rail").classList.toggle("mobile-open", open);
  });
  $$(".main-nav a").forEach(link => link.addEventListener("click", () => {
    nav.classList.remove("open");
    $(".left-rail").classList.remove("mobile-open");
    $("#mobile-menu-toggle").setAttribute("aria-expanded", "false");
  }));

  // Search and category filtering.
  const searchInput = $("#site-search");
  let cards = $$(".article-card");
  let activeCategory = "All";
  let query = "";
  let sortMode = "featured";
  let listMode = false;
  let visibleLimit = 9;
  function visibleCards() {
    return cards.filter(card => {
      const matchesCategory = activeCategory === "All" || card.dataset.category === activeCategory;
      const description = $(".article-card-body > p", card)?.textContent || "";
      const author = $(".author", card)?.textContent || "";
      const text = `${card.dataset.title || ""} ${card.dataset.category || ""} ${description} ${author}`.toLowerCase();
      return matchesCategory && text.includes(query.toLowerCase());
    });
  }
  function renderCards() {
    const matching = visibleCards();
    const sorted = [...matching];
    if (sortMode === "newest") sorted.sort((a,b) => new Date(b.dataset.date) - new Date(a.dataset.date));
    if (sortMode === "oldest") sorted.sort((a,b) => new Date(a.dataset.date) - new Date(b.dataset.date));
    if (sortMode === "popular") sorted.sort((a,b) => Number(b.dataset.popularity) - Number(a.dataset.popularity));
    if (sortMode === "liked") sorted.sort((a,b) => (Number(storage.get("noctra-engagement", {})[b.querySelector("[data-open-article]")?.dataset.openArticle]?.likes) || 0) - (Number(storage.get("noctra-engagement", {})[a.querySelector("[data-open-article]")?.dataset.openArticle]?.likes) || 0));
    const grid = $("#article-grid");
    sorted.forEach(card => grid.appendChild(card));
    // Rebuild editorial numbering from the actual current story order; never trust stale hard-coded labels.
    sorted.forEach((card, index) => {
      const label = card.querySelector(".image-index");
      if (label) {
        const raw = label.textContent.trim();
        const descriptor = label.dataset.descriptor || (raw.includes("/") ? raw.split("/").slice(1).join("/").trim() : (raw === "NOCTRA COMMUNITY" ? "COMMUNITY STORY" : raw));
        label.dataset.descriptor = descriptor || "NOCTRA JOURNAL";
        label.textContent = `${String(index + 1).padStart(2, "0")} / ${label.dataset.descriptor}`;
      }
    });
    const visibleSet = new Set(sorted.slice(0, visibleLimit));
    cards.forEach(card => card.classList.toggle("hidden", !visibleSet.has(card)));
    grid.classList.toggle("list-view", listMode);
    $("#results-count").textContent = String(matching.length).padStart(2, "0");
    const loadMore = $("#load-more");
    if (loadMore) {
      loadMore.classList.toggle("hidden", matching.length <= visibleLimit);
      loadMore.textContent = `Load more stories (${Math.min(visibleLimit, matching.length)} of ${matching.length})`;
    }
    $("#empty-state").classList.toggle("hidden", matching.length !== 0);
    grid.classList.toggle("hidden", matching.length === 0);
    $("#active-filter-label").textContent = `${activeCategory === "All" ? "All categories" : activeCategory} · ${query ? `Search: “${query}”` : "Showing stories"}`;
    $("#clear-filters").classList.toggle("hidden", activeCategory === "All" && !query);
    $$(".category-card").forEach(btn => btn.classList.toggle("active", btn.dataset.category === activeCategory));
    $$(".topic-link").forEach(btn => btn.classList.toggle("active", btn.dataset.category === activeCategory));
  }
  function setCategory(category) {
    activeCategory = category;
    visibleLimit = 6;
    renderCards();
    $("#latest").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  $$(".category-card, .topic-link, .tag-cloud button").forEach(button => button.addEventListener("click", () => setCategory(button.dataset.category)));
  searchInput.addEventListener("input", () => { query = searchInput.value.trim(); visibleLimit = 6; renderCards(); });
  $("#sort-select").addEventListener("change", event => { sortMode = event.target.value; renderCards(); });
  $$(".view-toggle").forEach(button => button.addEventListener("click", () => {
    listMode = button.dataset.view === "list";
    $$(".view-toggle").forEach(b => b.classList.toggle("active", b === button));
    renderCards();
  }));
  function clearFilters() { activeCategory = "All"; query = ""; visibleLimit = 6; searchInput.value = ""; $("#sort-select").value = "featured"; sortMode = "featured"; renderCards(); }
  $("#clear-filters").addEventListener("click", clearFilters);
  $("#empty-reset").addEventListener("click", clearFilters);
  $("#load-more").addEventListener("click", () => { visibleLimit += 6; renderCards(); });
  renderCards();

  // Bookmarks persist on this browser only (not a cloud account).
  let bookmarks = storage.get("noctra-bookmarks", []);
  function renderBookmarks() {
    const count = bookmarks.length;
    ["#bookmark-count", "#rail-bookmark-count", "#side-bookmark-count"].forEach(id => $(id).textContent = count);
    $$("[data-bookmark]").forEach(button => {
      const saved = bookmarks.includes(button.dataset.bookmark);
      button.classList.toggle("saved", saved);
      button.setAttribute("aria-pressed", String(saved));
      button.textContent = saved ? "✓" : "♧";
    });
    storage.set("noctra-bookmarks", bookmarks);
  }
  $$("[data-bookmark]").forEach(button => button.addEventListener("click", event => {
    event.stopPropagation();
    const id = button.dataset.bookmark;
    bookmarks = bookmarks.includes(id) ? bookmarks.filter(item => item !== id) : [...bookmarks, id];
    renderBookmarks();
    showToast(bookmarks.includes(id) ? "Saved to your reading list" : "Removed from your reading list");
  }));
  function openReadingList() {
    if (!bookmarks.length) return showNotice("Your reading list is empty.", "Tap the bookmark icon on any story to save it here. Saved items are stored on this browser for this demo.");
    const names = bookmarks.map(id => {
      const card = $(`[data-bookmark="${id}"]`)?.closest(".article-card");
      return card ? $(".article-title-button", card).textContent : id.replaceAll("-", " ");
    });
    showNotice("Your reading list", names.join(" • "));
  }
  ["#open-bookmarks", "#rail-bookmarks", "#profile-reading-list", "#side-reading-list"].forEach(id => $(id).addEventListener("click", openReadingList));
  renderBookmarks();

  // Demo article content. Replace sample text with your own original articles.
  const articleContent = {
    "slow-living": {title:"The art of living slowly",category:"CULTURE / LIFESTYLE",read:"6 min read",image:"https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=85",lede:"In a world that never stops asking for our attention, choosing a slower rhythm can be an act of clarity.",body:["Slowness is not the same as doing nothing. It is the deliberate choice to give a moment enough room to become meaningful. A walk without a destination, a meal without a screen, or a conversation without checking the time can return a little texture to an otherwise hurried day.","The goal is not to escape modern life. It is to participate in it more intentionally. Start with one small ritual that belongs only to you, and let it remind you that attention is a resource worth protecting."]},
    "future-tech": {title:"Tomorrow is being rewritten",category:"TECHNOLOGY / FUTURE",read:"8 min read",image:"https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=85",lede:"The future rarely arrives as one giant invention. More often, it is a thousand small improvements that change everyday life.",body:["Technology matters most when it makes a meaningful difference to people. From more accessible tools to cleaner energy systems, the most interesting innovations are not always the loudest ones.","The useful question is not only what we can build, but what we should build—and who gets to benefit from it."]},
    "stay-curious": {title:"Stay curious. Look closer.",category:"SCIENCE / WONDER",read:"5 min read",image:"https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1200&q=85",lede:"Wonder begins when we pause long enough to notice how much we have yet to understand.",body:["Curiosity is a practice. It asks us to keep a question open, to look for evidence, and to be willing to change our minds when we learn something new.","The world is full of extraordinary details hiding in ordinary places. The habit of looking closer makes daily life richer—and helps us separate a good explanation from an easy assumption."]},
    "city-future": {title:"The next era of cities: smart, green, human",category:"TECHNOLOGY",read:"6 min read",image:"https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1200&q=85",lede:"A better city is not just more connected. It is easier to live in, kinder to the planet, and designed around the people who call it home.",body:["Sensors and software can help cities understand traffic, energy use, and public services. But the most successful urban ideas combine technology with trees, reliable public transport, accessible public spaces, and homes people can afford.","Smart should mean thoughtful. The best measure of progress is not the number of screens in a city, but the quality of everyday life."]},
    "ai-creativity": {title:"Will AI replace human creativity?",category:"AI & FUTURE",read:"7 min read",image:"https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=1200&q=85",lede:"AI can generate astonishing variations. Human creativity also depends on lived experience, intention, context, and the choice of what matters.",body:["Creative tools have always changed the process of making things. New tools can help people explore possibilities faster, but a tool does not remove the need for judgement, taste, and responsibility.","The more useful question may be how people and AI can work together transparently—and how creators receive credit and fair treatment for their work."]},
    "digital-minimalism": {title:"The power of digital minimalism",category:"LIFESTYLE",read:"5 min read",image:"https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1200&q=85",lede:"A calmer digital life does not require abandoning technology. It begins by deciding which tools deserve a place in your attention.",body:["Try noticing which apps help you do something you value and which simply fill every quiet gap. A few intentional boundaries can make devices feel useful again rather than demanding.","Keep what serves you, remove what does not, and make room for offline experiences that cannot be reduced to a notification."]},
    "great-design": {title:"The mind behind great design",category:"CULTURE / CREATIVITY",read:"4 min read",image:"https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=85",lede:"Great design often feels effortless because someone has worked hard to remove friction, confusion, and noise.",body:["Good design is more than decoration. It helps people understand what matters, what they can do next, and why a product or place feels coherent.","The details—spacing, language, contrast, and the small moments of feedback—are often what turn a functional experience into a memorable one."]},
    "ocean-knows": {title:"What the ocean knows",category:"SCIENCE",read:"8 min read",image:"https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=1200&q=85",lede:"The ocean connects climate, biodiversity, food systems, and communities in ways scientists are still working to understand.",body:["Marine research reveals complex ecosystems, extraordinary adaptations, and the scale of the pressures facing coastal environments. Protecting them depends on good science and practical cooperation.","Learning about the ocean is a reminder that environmental questions rarely stop at borders. What happens in one part of the system can ripple far beyond it."]},
    "intentional-internet": {title:"A more intentional internet",category:"TECHNOLOGY",read:"6 min read",image:"https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=85",lede:"Online spaces can be designed to respect people's time, make information easier to find, and encourage healthier conversations.",body:["The shape of a digital product influences how people use it. Clear controls, thoughtful defaults, accessible design, and transparent policies can make online experiences more humane.","A better internet is not only a technical challenge. It is a set of choices about incentives, community standards, privacy, and what we decide to reward."]},
    "morning-routine": {title:"The quiet power of a morning routine",category:"LIFESTYLE",read:"5 min read",author:"Nora Williams",image:"https://images.unsplash.com/photo-1497250681960-ef046c08a56e?auto=format&fit=crop&w=1200&q=85",lede:"A morning routine does not need to be complicated to be useful. A few small choices can help create a calmer start.",body:["The first moments of a day often arrive with a list of demands: messages, plans, deadlines and decisions. A simple routine gives the mind a little space before the noise begins. It might be opening a window, drinking water, stretching gently or writing down the one task that matters most.","There is no perfect routine that works for everyone. The best one is realistic enough to repeat and flexible enough to change. Start with one small habit, notice whether it helps, and build from there without turning the morning into another competition."]},
    "reading-matters": {title:"Why reading still matters in a fast world",category:"CULTURE",read:"6 min read",author:"Ethan Brooks",image:"https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1200&q=85",lede:"When information moves quickly, reading gives an idea the time it needs to become clear.",body:["Short updates are useful, but they rarely offer the same sustained attention as a book or a thoughtful long-form essay. Reading asks us to follow an argument, remember earlier details and connect one idea to another. That practice can make complex subjects easier to understand.","Reading does not have to mean finishing a certain number of pages every day. A few focused minutes with a subject you genuinely care about can be a meaningful beginning. The important thing is to make room for curiosity beyond the headline."]},
    "clean-energy": {title:"Clean energy and the next great transition",category:"TECHNOLOGY",read:"7 min read",author:"Riley Chen",image:"https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&w=1200&q=85",lede:"The shift toward cleaner power is about more than new technology; it is also about infrastructure, access and thoughtful planning.",body:["Solar panels and wind turbines are now familiar sights in many places. Their growth shows how energy systems can change when engineering, investment and public policy move in the same direction. Batteries and modern electricity grids also matter because renewable sources do not produce the same amount of power at every moment.","The transition is not identical everywhere. Each region has different resources, needs and challenges. A successful clean-energy future will depend on reliable systems, careful environmental planning and making the benefits available to more communities."]},
    "looking-at-stars": {title:"A beginner's guide to looking at the stars",category:"SCIENCE",read:"5 min read",author:"Maya Patel",image:"https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1200&q=85",lede:"The night sky can feel less distant when you learn a few simple ways to observe it.",body:["Begin by choosing a clear night and a place away from the brightest streetlights. Give your eyes time to adjust, then look for familiar patterns rather than trying to identify everything at once. A basic sky map can help you recognise bright stars and constellations as the seasons change.","You can learn a surprising amount without specialist equipment. Notice how the Moon changes shape, watch where bright planets appear, and keep a small record of what you see. Astronomy starts with patient observation and the willingness to ask what lies beyond the familiar."]},
    "think-clearly-ai": {title:"Learning to think clearly in the age of AI",category:"AI & FUTURE",read:"6 min read",author:"Daniel Kim",image:"https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=85",lede:"AI tools can produce answers quickly, but understanding still depends on asking good questions and checking evidence.",body:["A fluent answer is not automatically a correct one. When using AI or searching online, pause to identify the original source, check whether the information is current and compare important claims with reliable references. This habit is useful for school, work and everyday decisions.","Critical thinking does not mean rejecting every new tool. It means knowing what a tool can help with, where it may be uncertain and when human judgement is needed. Use technology to explore ideas, then take responsibility for evaluating them."]},
    "ordinary-photography": {title:"Photography: finding stories in ordinary places",category:"CULTURE",read:"4 min read",author:"Ava Morgan",image:"https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&w=1200&q=85",lede:"Interesting photographs do not always require extraordinary locations. Sometimes they begin with paying closer attention.",body:["Light changes the appearance of a familiar street, a window or a cup on a table. By noticing direction, contrast and small details, photographers can turn an ordinary scene into a picture with a clear mood. Moving a few steps or waiting for a moment can change the story completely.","A useful way to practise is to choose one everyday subject and photograph it from several viewpoints. Think about what belongs in the frame and what can be left out. Over time, this exercise builds observation and helps a personal style develop naturally."]},
    "small-urban-gardens": {title:"The small urban gardens changing city life",category:"LIFESTYLE",read:"5 min read",author:"Nora Williams",image:"https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"A balcony, a rooftop or an unused corner can become a pocket of green.",body:["Urban gardening is not only about growing food. It can cool a neighbourhood, support pollinators and give residents a shared place to care for. Even a few containers can make a difference when they are chosen for the light and space available.","Start with plants suited to the local climate and keep the setup simple. Herbs, seasonal flowers and hardy leafy greens are often good ways to learn. The value of a small garden is measured not just in harvests, but in the everyday connection it creates with nature."]},
    "sound-of-silence": {title:"The sound of silence: why quiet spaces matter",category:"CULTURE",read:"4 min read",author:"Ethan Brooks",image:"https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"Quiet is not empty; it gives thoughts room to settle.",body:["Many public and private spaces are filled with constant sound. Music, traffic, alerts and conversations can make it difficult to notice how much attention is being used. A quiet moment can help us pause and decide what deserves our focus.","Silence does not need to mean complete isolation. It may be a short walk without audio, a calm corner in a library or a few minutes before starting a task. Making room for quiet is one practical way to make daily environments more considerate."]},
    "future-of-public-transport": {title:"Rethinking the future of public transport",category:"TECHNOLOGY",read:"6 min read",author:"Riley Chen",image:"https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"Reliable public transport can make cities more accessible and less congested.",body:["A useful transport network is about more than moving vehicles. It connects homes with schools, workplaces, markets and public spaces. Frequent services, clear information and safe walking routes make it easier for people to choose shared transport.","Technology can help coordinate routes and provide live updates, but good planning still begins with people. Cities need systems that are affordable, accessible to people with disabilities and dependable outside peak hours too."]},
    "learning-through-mistakes": {title:"Learning through mistakes, one attempt at a time",category:"CULTURE",read:"5 min read",author:"Maya Patel",image:"https://images.unsplash.com/photo-1453738773917-9c3eff1db985?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"Progress often becomes visible only after we look back at what did not work.",body:["A mistake can show where an idea was incomplete or where a method needs to change. Treating it as information rather than a final judgement makes it easier to identify the next useful step. This applies to creative work, learning a skill and solving unfamiliar problems.","Reflection works best when it is specific. Ask what you expected, what actually happened and what you would try differently next time. Small adjustments repeated over time can build stronger understanding than waiting for a perfect first attempt."]},
    "hidden-life-of-trees": {title:"The hidden life of trees around us",category:"SCIENCE",read:"6 min read",author:"Ava Morgan",image:"https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"A tree is part of a wider habitat, not simply a feature of the landscape.",body:["Trees provide shade, store carbon and create habitats for birds, insects and other organisms. Their roots interact with soil and water, while leaves influence the temperature and humidity of nearby spaces. Looking closely at a local tree can reveal a small ecosystem.","Protecting urban trees requires care over many years: suitable planting locations, healthy soil, enough water and room for roots. Planting matters, but looking after mature trees is equally important because their benefits grow over time."]},
    "designing-for-everyone": {title:"Designing spaces that work for everyone",category:"CULTURE",read:"5 min read",author:"Daniel Kim",image:"https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"Inclusive design begins by noticing that people experience the same place in different ways.",body:["A staircase, a confusing sign or a crowded doorway can make an ordinary task difficult for some visitors. Thoughtful design considers different ages, abilities and circumstances from the beginning instead of treating accessibility as an afterthought.","Clear signs, step-free routes, readable contrast and flexible seating can improve a space for many people. Asking users about their experiences is often the best starting point for finding barriers that designers may otherwise miss."]},
    "food-waste-small-choices": {title:"Food waste: the impact of small everyday choices",category:"LIFESTYLE",read:"5 min read",author:"Noah Williams",image:"https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"Planning, storing and sharing food thoughtfully can reduce avoidable waste.",body:["Food waste can happen at farms, shops, restaurants and homes. At home, forgotten ingredients and oversized portions are common reasons good food is thrown away. A little planning can help people use what they already have.","Checking the fridge before shopping, storing ingredients correctly and using leftovers safely are practical habits. Community fridges and food-sharing groups can also help redirect surplus food where suitable local services exist."]},
    "small-museums-big-stories": {title:"Small museums, big stories",category:"CULTURE",read:"5 min read",author:"Nina Brooks",image:"https://images.unsplash.com/photo-1561214115-f2f134cc4912?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"A small museum can preserve the details that make a place feel unique.",body:["A museum does not need enormous galleries to hold an important story. Local collections often preserve photographs, tools, letters and objects that reveal how a community has changed.","These places also create opportunities for people to share memories and ask new questions about their surroundings. Supporting a small museum can mean visiting, volunteering, attending a talk or simply learning about the people who built its collection."]},
    "repair-culture": {title:"The return of repair culture",category:"LIFESTYLE",read:"6 min read",author:"Arjun Mehta",image:"https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"Fixing everyday objects can save resources and reconnect us with how things are made.",body:["For years, many products have been treated as disposable when a small fault appears. Repair culture offers another approach: understand the problem, replace what is worn and keep useful objects in service for longer.","Repair cafés, community workshops and clear product manuals can make practical skills easier to share. Not every item is safe or economical to repair, but choosing repair when it makes sense can reduce waste and help people value craftsmanship."]},
    "sound-of-cities": {title:"The sound of cities",category:"SCIENCE",read:"5 min read",author:"Leah Carter",image:"https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"The sounds around us reveal how a city is designed and how people experience it.",body:["A city has a soundtrack: buses braking, footsteps, birds, conversations and construction. These sounds are more than background noise. They can tell us where traffic is concentrated, where public life gathers and which spaces offer a moment of calm.","Urban sound studies help planners understand how streets and public spaces are experienced. Trees, quieter road surfaces, thoughtful building design and safe pedestrian areas can all contribute to a more comfortable sound environment."]},
    "water-wise-homes": {title:"Simple ways to make homes more water-wise",category:"LIFESTYLE",read:"4 min read",author:"Noah Williams",image:"https://images.unsplash.com/photo-1437482078695-73f5ca6c96e2?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"Everyday choices at home can help reduce unnecessary water use.",body:["Water is easy to take for granted when it arrives through a tap. Yet treating, moving and heating water all require resources. Paying attention to leaks, choosing efficient fixtures and using only what is needed can make a difference over time.","The most useful changes are practical and consistent. Check taps and pipes, run appliances with suitable full loads and choose plants that suit the local climate. Water-wise habits work best when they fit naturally into everyday routines."]},
    "asking-better-questions": {title:"The craft of asking better questions",category:"CULTURE",read:"5 min read",author:"Maya Patel",image:"https://images.unsplash.com/photo-1455390582262-044c132e3a86?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"A thoughtful question can open a conversation and lead to a clearer answer.",body:["Good questions do more than request information. They help define a problem, reveal assumptions and make room for perspectives that might otherwise be missed. In learning and collaboration, the quality of a question can shape the direction of the entire discussion.","Try being specific about what you want to understand, then leave room for an unexpected answer. Listening carefully to the response often suggests the next question. Curiosity becomes more useful when it is paired with patience and a willingness to revise an assumption."]},
    "future-of-libraries": {title:"How libraries are changing with the times",category:"CULTURE",read:"6 min read",author:"Ethan Brooks",image:"https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"Modern libraries combine books with welcoming spaces, digital access and community learning.",body:["Libraries remain places to discover books and reliable information, but their role has expanded. Many offer digital resources, study areas, workshops and support for people learning new skills. They can be quiet reading rooms and active community spaces at the same time.","The central idea has not changed: knowledge should be easier to reach. As technology changes, libraries can help people navigate information while preserving the value of shared public spaces."]},
    "patterns-in-the-night-sky": {title:"Patterns hidden in the night sky",category:"SCIENCE",read:"5 min read",author:"Maya Patel",image:"https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"Learning a few constellations makes looking at the night sky more rewarding.",body:["The stars can appear scattered at first, but people have long used familiar patterns to navigate and tell stories. Constellations are convenient ways to divide the sky into recognizable regions, even though their stars may be at very different distances from Earth.","Start with one easy pattern and observe how its position changes during the evening and across seasons. A simple sky guide can help identify bright stars and planets. The goal is not to memorize everything, but to become more familiar with the changing sky."]},
    "small-steps-to-better-focus": {title:"Small steps toward better focus",category:"LIFESTYLE",read:"4 min read",author:"Priya Sharma",image:"https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"A focused session often begins with a clear next step, not a perfect plan.",body:["When a task feels large, it can be difficult to decide where to begin. Breaking it into a small action—opening the document, listing the questions or reading one page—makes the first step easier to see.","A useful focus routine can include a short list, a comfortable workspace and planned breaks. Different methods suit different people, so experiment gently and keep the parts that make it easier to return to the task."]},
    "maps-that-tell-stories": {title:"Maps that tell stories beyond directions",category:"SCIENCE",read:"4 min read",author:"Maya Patel",image:"https://images.unsplash.com/photo-1524666041070-9fc7f9f5b267?auto=format&amp;fit=crop&amp;w=900&amp;q=80",lede:"A map can reveal patterns about a place that are difficult to notice from a single viewpoint.",body:["Maps are used to show much more than roads. They can describe rainfall, languages, migration, public services and changes in land use. Choosing what information to include—and what to leave out—shapes the story a map tells.","Reading a map carefully means checking its date, scale, source and legend. A clear visual can make complex information easier to explore, but it should also explain its limits so readers do not mistake a simplified picture for the whole story."]},
  };
  let history = storage.get("noctra-history", []);
  function openArticle(id) {
    const article = articleContent[id];
    if (!article) return showToast("This story is coming soon.");
    history = [id, ...history.filter(item => item !== id)].slice(0, 10);
    storage.set("noctra-history", history);
    $("#article-modal-content").innerHTML = `
      <span class="section-kicker">THE NOCTRA JOURNAL</span>
      <h2>${escapeHTML(article.title)}</h2>
      <div class="article-modal-meta"><span>${escapeHTML(article.category)}</span><span>·</span><span>${escapeHTML(article.read)}</span><span>·</span><span>${escapeHTML(article.author || "NOCTRA Editorial")}</span><span>·</span><span>${new Date((userPosts.find(post => post.id === id)?.date) || Date.now()).toLocaleDateString()}</span></div>
      <img class="article-modal-image" src="${article.image}" alt="">
      <div class="article-modal-body"><p class="article-lede">${escapeHTML(article.lede)}</p>${article.body.map(p=>`<p>${escapeHTML(p)}</p>`).join("")}<p><em>This is sample editorial content for the NOCTRA college-project prototype. Replace it with original writing before publishing.</em></p></div>
      <div class="article-modal-actions"><button class="button button-outline" id="modal-bookmark" data-bookmark="${id}">♧ Save story</button><button class="button button-dark" id="modal-close-button">Continue exploring ↗</button></div>`;
    const ownPost = userPosts.find(post => post.id === id);
    if (ownPost) {
      const ownerActions=document.createElement("div");
      ownerActions.className="article-owner-actions";
      ownerActions.innerHTML='<button class="button button-outline" id="edit-own-post" type="button">Edit my story</button><button class="button button-outline" id="delete-own-post" type="button">Delete story</button>';
      $("#article-modal-content").append(ownerActions);
      $("#edit-own-post").addEventListener("click",()=>{closeDialog($("#article-modal"));openEditor(ownPost);});
      $("#delete-own-post").addEventListener("click",()=>{
        if(!window.confirm("Delete this story from this browser?"))return;
        const index=userPosts.findIndex(post=>post.id===id);if(index>=0)userPosts.splice(index,1);
        storage.set("noctra-user-posts",userPosts);bookmarks=bookmarks.filter(item=>item!==id);renderBookmarks();
        $(`[data-open-article="${id}"]`)?.closest(".article-card")?.remove();cards=$$(".article-card");renderCards();closeDialog($("#article-modal"));showToast("Your story was deleted.");
      });
    }
    const engagement=document.createElement("section");
    engagement.className="article-engagement";
    const engagementData=storage.get("noctra-engagement",{});
    const current=engagementData[id]||{likes:0,liked:false,comments:[]};
    engagement.innerHTML=`<div class="engagement-top"><button class="button button-outline" id="article-like" type="button">${current.liked?"♥":"♡"} ${current.likes} likes</button><span class="article-view-count">${(Number(storage.get("noctra-views",{})[id])||0)+1} reads</span></div><div class="comment-area"><strong>Conversation</strong><div id="article-comments"></div><div class="comment-compose"><input id="new-comment" maxlength="240" placeholder="Add a thoughtful comment"><button class="button button-dark" id="post-comment" type="button">Post</button></div></div>`;
    $("#article-modal-content").append(engagement);
    const views=storage.get("noctra-views",{});views[id]=(Number(views[id])||0)+1;storage.set("noctra-views",views);
    const commentsNode=$("#article-comments");
    function drawComments(){commentsNode.innerHTML=current.comments.length?current.comments.map(comment=>`<p class="reader-comment"><strong>${escapeHTML(comment.author)}</strong> ${escapeHTML(comment.text)}</p>`).join(""):'<p class="form-note">Be the first to start the conversation.</p>';}
    drawComments();
    $("#article-like").addEventListener("click",()=>{
      current.liked=!current.liked;current.likes=Math.max(0,current.likes+(current.liked?1:-1));engagementData[id]=current;storage.set("noctra-engagement",engagementData);
      $("#article-like").textContent=`${current.liked?"♥":"♡"} ${current.likes} likes`;
    });
    $("#post-comment").addEventListener("click",()=>{
      const text=$("#new-comment").value.trim();if(!text)return showToast("Write a comment first.");
      current.comments.push({author:profile?.name||"Reader",text,date:new Date().toISOString()});engagementData[id]=current;storage.set("noctra-engagement",engagementData);$("#new-comment").value="";drawComments();showToast("Comment added on this browser.");
    });
    const bookmarkButton = $("#modal-bookmark");
    const saved = bookmarks.includes(id);
    bookmarkButton.textContent = saved ? "✓ Saved" : "♧ Save story";
    bookmarkButton.classList.toggle("button-light", saved);
    bookmarkButton.addEventListener("click", () => {
      bookmarks = bookmarks.includes(id) ? bookmarks.filter(item=>item!==id) : [...bookmarks,id];
      renderBookmarks();
      bookmarkButton.textContent = bookmarks.includes(id) ? "✓ Saved" : "♧ Save story";
      showToast(bookmarks.includes(id) ? "Saved to your reading list" : "Removed from your reading list");
    });
    $("#modal-close-button").addEventListener("click", () => closeDialog($("#article-modal")));
    openDialog($("#article-modal"));
  }
  function escapeHTML(value) { return String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch])); }
  // Delegate article opening so existing cards and dynamically published cards both work.
  $("#article-grid")?.addEventListener("click", event => {
    if (event.target.closest("[data-bookmark]")) return;
    const opener = event.target.closest("[data-open-article]");
    const card = event.target.closest(".article-card");
    const target = opener || card?.querySelector("[data-open-article]");
    if (target?.dataset.openArticle) openArticle(target.dataset.openArticle);
  });

  // Demo profile only. Never collect/store passwords in this front-end prototype.
  let profile = storage.get("noctra-profile", null);
  let authMode = "signin";
  let pendingPlan = "plus";
  function renderProfile() {
    const guest = !profile;
    const name = guest ? "Welcome, reader" : profile.name;
    const email = guest ? "Your personal reading space" : profile.email;
    const tier = guest ? "FREE READER" : (profile.plan === "patron" ? "FOUNDER'S CIRCLE" : profile.plan === "plus" ? "NOCTRA PLUS" : "FREE READER");
    $("#profile-name").textContent = guest ? "Guest reader" : profile.name;
    $("#profile-email").textContent = guest ? "Sign in to personalise" : profile.email;
    $("#side-profile-name").textContent = name;
    $("#side-profile-email").textContent = email;
    $("#member-pill").textContent = tier;
    $("#side-member-pill").textContent = tier;
    $("#last-login").textContent = guest ? "Last login: Not signed in" : `Last login: ${profile.lastLogin}`;
    $("#side-last-login").textContent = guest ? "Guest session — demo" : `Last login: ${profile.lastLogin}`;
    $$(".signout-row").forEach(el => el.classList.toggle("hidden", guest));
    $("#profile-action").textContent = guest ? "Sign in / create account" : "Edit demo profile";
    $("#side-profile-action").textContent = guest ? "♙  Sign in / create account" : "♙  My profile";
    $("#side-signin").textContent = guest ? "Sign in / create account" : "View demo profile";
    const avatarLetter = guest ? "N" : (profile.name.trim()[0] || "N").toUpperCase();
    $$(".avatar").forEach(el => el.textContent = avatarLetter);
  }
  function toggleProfileMenu(force) {
    const menu = $("#profile-menu");
    const show = force ?? menu.classList.contains("hidden");
    menu.classList.toggle("hidden", !show);
    $("#profile-toggle").setAttribute("aria-expanded", String(show));
  }
  $("#profile-toggle").addEventListener("click", event => { event.stopPropagation(); toggleProfileMenu(); });
  document.addEventListener("click", event => {
    if (!$("#profile-menu").contains(event.target) && !$("#profile-toggle").contains(event.target)) toggleProfileMenu(false);
  });
  document.addEventListener("keydown", event => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); searchInput.focus(); }
    if (event.key === "Escape") toggleProfileMenu(false);
  });
  function openAuth(mode = "signin") {
    authMode = mode;
    $("#auth-title").textContent = mode === "signup" ? "Make yourself at home." : "Welcome back.";
    $("#auth-name").classList.toggle("hidden", mode !== "signup");
    $("#auth-name-label").classList.toggle("hidden", mode !== "signup");
    $("#auth-name").required = mode === "signup";
    $("#auth-submit").textContent = mode === "signup" ? "Create demo profile" : "Continue as demo reader";
    $("#auth-switch").textContent = mode === "signup" ? "Already here? Sign in instead" : "New here? Create a demo profile";
    openDialog($("#auth-modal"));
  }
  ["#profile-action", "#side-profile-action", "#side-signin"].forEach(id => $(id).addEventListener("click", () => {
    toggleProfileMenu(false);
    if (profile) showNotice("Your demo profile", `${profile.name} (${profile.email}). Membership: ${profile.plan}. This profile is saved only in this browser and is not a secure account.`);
    else openAuth("signin");
  }));
  $("#auth-switch").addEventListener("click", () => openAuth(authMode === "signup" ? "signin" : "signup"));
  $("#auth-form").addEventListener("submit", event => {
    event.preventDefault();
    const email = $("#auth-email").value.trim();
    const name = authMode === "signup" ? $("#auth-name").value.trim() : (profile?.name || email.split("@")[0] || "Reader");
    if (!email.includes("@")) return showToast("Please enter a valid email address.");
    profile = {name, email, plan: profile?.plan || "free", lastLogin: new Date().toLocaleString(undefined, {dateStyle:"medium",timeStyle:"short"})};
    storage.set("noctra-profile", profile);
    renderProfile();
    closeDialog($("#auth-modal"));
    $("#auth-form").reset();
    showToast("Demo profile saved on this browser.");
  });
  ["#signout-button"].forEach(id => $(id).addEventListener("click", () => {
    profile = null; storage.set("noctra-profile", null); renderProfile(); toggleProfileMenu(false); showToast("Signed out of the demo profile.");
  }));
  $("#open-settings").addEventListener("click", () => showNotice("Reading preferences", "Theme preference is saved on this browser. Profile and bookmark data in this prototype are local-only; secure multi-device accounts need a backend."));
  $("#side-history").addEventListener("click", () => {
    if (!history.length) return showNotice("Reading history", "Open an article to see it in your demo reading history.");
    showNotice("Recently read", history.map(id => articleContent[id]?.title || id).join(" • "));
  });

  // NOCTRA demo checkout. Real payment confirmation requires a provider + backend.
  const UPI_ID = "9306706832-2@ybl";
  const PAYEE_NAME = "Parashar's Zoining";
  const planDetails = {
    free: {title:"Continue as a Free Reader", price:"₹0 / forever", label:"Free Reader", description:"Public stories, local reading list, and optional weekly newsletter."},
    plus: {title:"Join NOCTRA Plus", price:"₹19 / month", label:"NOCTRA Plus", description:"Exclusive member-only stories and curated reading collections."},
    patron: {title:"Join the Founder's Circle", price:"₹2,499 / year", label:"Founder's Circle", description:"A yearly supporter tier. This tier is not connected to the ₹19 monthly UPI checkout."}
  };
  function currentUpiUri() {
    const amount = pendingPlan === "patron" ? "2499.00" : "19.00";
    const paymentNote = pendingPlan === "patron" ? "NOCTRA Founders Circle yearly" : "NOCTRA Plus monthly subscription";
    return `upi://pay?pa=${encodeURIComponent(UPI_ID)}&pn=${encodeURIComponent(PAYEE_NAME)}&am=${amount}&cu=INR&tn=${encodeURIComponent(paymentNote)}`;
  }
  function refreshPaymentIntent() {
    const uri = currentUpiUri();
    $("#upi-payment-link").href = uri;
    const amount = pendingPlan === "patron" ? "₹2,499.00" : "₹19.00";
    if ($("#qr-amount")) $("#qr-amount").textContent = amount;
    $("#upi-qr-image").src = "https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=" + encodeURIComponent(uri);
  }
  const qrImage = $("#upi-qr-image");
  if (qrImage) {
    qrImage.addEventListener("load", () => { $("#qr-loading")?.classList.add("hidden"); });
    qrImage.addEventListener("error", () => {
      const loading = $("#qr-loading");
      if (loading) loading.textContent = "QR couldn't load. Check your internet connection or use the UPI app button.";
    });
  }

  function selectPaymentMethod(method) {
    $$(".payment-tab").forEach(tab => {
      const selected = tab.dataset.method === method;
      tab.classList.toggle("active", selected);
      tab.setAttribute("aria-selected", String(selected));
    });
    $$(".payment-panel").forEach(panel => panel.classList.toggle("hidden", panel.dataset.panel !== method));
  }
  $$(".payment-tab").forEach(tab => tab.addEventListener("click", () => selectPaymentMethod(tab.dataset.method)));

  $$(".plan-button").forEach(button => button.addEventListener("click", () => {
    pendingPlan = button.dataset.plan;
    const plan = planDetails[pendingPlan];
    $("#checkout-title").textContent = plan.title;
    $("#checkout-description").textContent = plan.description;
    $("#checkout-plan-name").textContent = plan.label;
    $("#checkout-price").textContent = plan.price;
    const isPaidMonthly = pendingPlan === "plus" || pendingPlan === "patron";
    $("#payment-method-area").classList.toggle("hidden", !isPaidMonthly);
    $("#copy-upi-id").classList.toggle("hidden", !isPaidMonthly);
    $("#copy-upi-id-qr").classList.toggle("hidden", !isPaidMonthly);
    $("#payment-help").classList.toggle("hidden", !isPaidMonthly);
    $("#confirm-demo-subscription").classList.toggle("hidden", pendingPlan !== "free");
    $("#payment-done").classList.toggle("hidden", !isPaidMonthly);
    $("#payment-status-note").classList.toggle("hidden", !isPaidMonthly);
    refreshPaymentIntent();
    $(".demo-notice").classList.toggle("hidden", !isPaidMonthly);
    $("#payment-result").classList.add("hidden");
    selectPaymentMethod("upi");
    openDialog($("#checkout-modal"));
  }));
  // Payment link is populated by refreshPaymentIntent() when a plan is selected.
  $("#copy-upi-id").addEventListener("click", copyUpiId);
  $("#copy-upi-id-qr").addEventListener("click", copyUpiId);
  async function copyUpiId() {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      showToast("UPI ID copied.");
    } catch {
      showNotice("UPI ID", UPI_ID + "\nCopy it manually if clipboard access is unavailable.");
    }
  }
  $("#payment-help").addEventListener("click", () => {
    $("#payment-result").classList.remove("hidden");
    $("#payment-method-area").classList.add("hidden");
    $(".demo-notice").classList.add("hidden");
    $("#payment-help").classList.add("hidden");
  });
  $("#back-to-payment-options").addEventListener("click", () => {
    $("#payment-result").classList.add("hidden");
    $("#payment-method-area").classList.remove("hidden");
    $(".demo-notice").classList.remove("hidden");
    $("#payment-help").classList.remove("hidden");
    selectPaymentMethod("upi");
  });
  $("#payment-done").addEventListener("click", async () => {
    const status = $("#payment-status-note");
    const done = $("#payment-done");
    done.disabled = true;
    done.textContent = "CHECKING PAYMENT…";
    status.textContent = "Requesting a payment-status check. This local demo has no payment-provider connection, so it cannot verify or activate a subscription.";
    status.classList.add("is-pending");
    try {
      const response = await fetch("/api/checkout/session", {
        method: "POST", headers: {"Content-Type":"application/json"},
        body: JSON.stringify({plan: pendingPlan})
      });
      if (response.ok) {
        const data = await response.json();
        status.textContent = `Status: ${data.checkout.status}. Reference: ${data.checkout.reference}. No membership has been activated.`;
      } else {
        status.textContent = "Payment status is pending verification. No membership has been activated.";
      }
    } catch {
      status.textContent = "Payment status is pending verification. Run the NOCTRA local server to create a demo reference. No membership has been activated.";
    } finally {
      done.disabled = false;
      done.textContent = "PAYMENT DONE";
    }
  });

  $("#confirm-demo-subscription").addEventListener("click", () => {
    if (pendingPlan === "free") {
      if (!profile) {
        closeDialog($("#checkout-modal"));
        openAuth("signup");
        showToast("Create a demo profile first.");
        return;
      }
      profile.plan = "free";
      storage.set("noctra-profile", profile);
      renderProfile();
      closeDialog($("#checkout-modal"));
      showToast("Free reader plan activated.");
    }
  });

  // Newsletter forms only validate and display a demo confirmation; they do not send/store emails remotely.
  function handleNewsletter(formId, emailId, messageId) {
    $(formId).addEventListener("submit", event => {
      event.preventDefault();
      const email = $(emailId).value.trim();
      if (!email.includes("@")) return showToast("Enter a valid email address.");
      $(messageId).textContent = "Thanks! Demo signup recorded in this session.";
      $(emailId).value = "";
      showToast("Newsletter demo signup complete.");
    });
  }
  handleNewsletter("#newsletter-form", "#newsletter-email", "#newsletter-message");
  handleNewsletter("#side-newsletter-form", "#side-newsletter-email", "#side-newsletter-message");

  // Small quality-of-life controls.
  $("#back-to-top").addEventListener("click", () => window.scrollTo({top:0,behavior:"smooth"}));
  $("#notice-ok").addEventListener("click", () => closeDialog($("#notice-modal")));
  $("#announcement-close")?.addEventListener("click", () => $(".announcement-bar").remove());
  $(".announcement-close")?.addEventListener("click", () => $(".announcement-bar")?.remove());

  // Local publishing studio: a transparent single-browser prototype (not a hosted account system).
  const userPosts = storage.get("noctra-user-posts", []);
  const userDrafts = storage.get("noctra-user-drafts", []);
  let editingPostId = null;
  function slugify(value) { return value.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,48) || "my-story"; }
  function postCard(post) {
    const card=document.createElement("article");
    const cover = /^https?:\/\//i.test(post.image || "") ? post.image : "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80";
    card.className="article-card user-article-card";
    card.dataset.category=post.category; card.dataset.title=post.title.toLowerCase(); card.dataset.date=post.date; card.dataset.popularity="0";
    card.innerHTML=`<div class="article-image-wrap"><img src="${escapeHTML(cover)}" alt="" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80'"><span class="image-index">NOCTRA COMMUNITY</span><button class="bookmark-button" data-bookmark="${post.id}" aria-label="Bookmark story">♧</button></div><div class="article-card-body"><div class="article-label"><span>${escapeHTML(post.category.toUpperCase())}</span><span>COMMUNITY STORY</span></div><h3><button class="article-title-button" data-open-article="${post.id}">${escapeHTML(post.title)}</button></h3><p>${escapeHTML(post.subtitle || post.content.slice(0,120))}</p><div class="article-card-footer"><span class="author"><span class="author-avatar">${escapeHTML((post.author||"N")[0].toUpperCase())}</span> ${escapeHTML(post.author||"NOCTRA Reader")}</span><span>${new Date(post.date).toLocaleDateString(undefined,{month:"short",day:"numeric"})}</span></div></div>`;
    return card;
  }
  function addPostToFeed(post) {
    const grid=$("#article-grid");
    const existing=grid.querySelector(`[data-open-article="${post.id}"]`)?.closest(".article-card");
    if(existing) existing.remove();
    grid.prepend(postCard(post));
    cards=$$(".article-card");
    const bookmark=grid.querySelector(`[data-bookmark="${post.id}"]`);
    bookmark?.addEventListener("click",event=>{
      event.stopPropagation();
      bookmarks=bookmarks.includes(post.id)?bookmarks.filter(x=>x!==post.id):[...bookmarks,post.id];
      renderBookmarks();
      showToast(bookmarks.includes(post.id)?"Saved to your reading list":"Removed from your reading list");
    });
    renderCards(); renderBookmarks();
  }
  function syncUserPosts() {
    userPosts.forEach(post=>{
      articleContent[post.id]={title:post.title,category:post.category.toUpperCase(),read:"Community story",image:post.image||"",lede:post.subtitle||"",body:post.content.split(/\n{2,}/).filter(Boolean),author:post.author};
      addPostToFeed(post);
    });
  }
  function openEditor(post=null) {
    editingPostId=post?.id||null;
    $("#editor-heading").textContent=post?"Edit your story.":"Write your story.";
    $("#blog-title").value=post?.title||"";
    $("#blog-subtitle").value=post?.subtitle||"";
    $("#blog-category").value=post?.category||"Technology";
    $("#blog-image").value=post?.image||"";
    $("#blog-content").value=post?.content||"";
    openDialog($("#blog-editor-modal"));
  }
  $("#open-blog-editor").addEventListener("click",()=>{
    if(!profile){openAuth("signin");showToast("Sign in with a demo profile before writing.");return;}
    openEditor();
  });
  $("#save-blog-draft").addEventListener("click",()=>{
    const draft={id:editingPostId||`draft-${Date.now()}`,title:$("#blog-title").value.trim(),subtitle:$("#blog-subtitle").value.trim(),category:$("#blog-category").value,image:$("#blog-image").value.trim(),content:$("#blog-content").value.trim(),author:profile?.name||"NOCTRA Reader",date:new Date().toISOString()};
    if(!draft.title||!draft.content)return showToast("Add a title and some story content first.");
    const idx=userDrafts.findIndex(d=>d.id===draft.id); if(idx>=0)userDrafts[idx]=draft;else userDrafts.push(draft);
    storage.set("noctra-user-drafts",userDrafts); showToast("Draft saved on this browser.");
  });
  $("#blog-editor-form").addEventListener("submit",event=>{
    event.preventDefault();
    if(!profile)return showToast("Please sign in before publishing.");
    const post={id:editingPostId||`reader-${Date.now()}`,title:$("#blog-title").value.trim(),subtitle:$("#blog-subtitle").value.trim(),category:$("#blog-category").value,image:$("#blog-image").value.trim(),content:$("#blog-content").value.trim(),author:profile.name,date:new Date().toISOString()};
    if(post.content.length<40)return showToast("Please write at least 40 characters.");
    const idx=userPosts.findIndex(p=>p.id===post.id);if(idx>=0)userPosts[idx]=post;else userPosts.unshift(post);
    storage.set("noctra-user-posts",userPosts);userDrafts.splice(0,userDrafts.length,...userDrafts.filter(d=>d.id!==post.id));storage.set("noctra-user-drafts",userDrafts);
    articleContent[post.id]={title:post.title,category:post.category.toUpperCase(),read:"Community story",image:post.image,lede:post.subtitle,body:post.content.split(/\n{2,}/).filter(Boolean),author:post.author};
    addPostToFeed(post);closeDialog($("#blog-editor-modal"));$("#blog-editor-form").reset();editingPostId=null;showToast("Your story is now published in this browser.");
  });
  syncUserPosts();
  // Search can be expanded on narrow screens without hiding the input permanently.
  $("#mobile-search-toggle")?.addEventListener("click",()=>{
    const control=$(".search-control");control.classList.toggle("mobile-search-open");
    if(control.classList.contains("mobile-search-open"))searchInput.focus();
  });

  renderProfile();
})();