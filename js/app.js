(() => {
  "use strict";

  const site = window.SITE_DATA;
  const locations = window.LOCATIONS || [];
  const page = document.body.dataset.page;
  const pages = ["home", "about", "courses", "batches", "results", "teachers", "events", "admission", "notices", "contact"];
  const pageFiles = { home: "index.php", about: "about.php", courses: "courses.php", batches: "batches.php", results: "results.php", teachers: "teachers.php", events: "events.php", admission: "admission.php", notices: "notices.php", contact: "contact.php" };
  const pageTitleKeys = { home: "seoHomeTitle", about: "seoAboutTitle", courses: "seoCoursesTitle", batches: "seoBatchesTitle", results: "seoResultsTitle", teachers: "seoTeachersTitle", events: "seoEventsTitle", admission: "seoAdmissionTitle", notices: "seoNoticesTitle", contact: "seoContactTitle" };
  const descriptionKeys = { home: "descHome", about: "descAbout", courses: "descCourses", batches: "descBatches", results: "descResults", teachers: "descTeachers", events: "descEvents", admission: "descAdmission", notices: "descNotices", contact: "descContact" };
  const dataFor = { programmes: window.PROGRAMMES || [], batches: window.BATCHES || [], results: window.RESULTS || [], notices: window.NOTICES || [], teachers: window.TEACHERS || [], aboutSections: window.ABOUT_SECTIONS || [], homePhotos: window.HOME_PHOTOS || [], events: window.EVENTS || [] };
  let language = "bn";
  let closeOpenMenu = () => {};
  let savedLocationId = "";
  try {
    const savedLanguage = localStorage.getItem("institute-language");
    if (savedLanguage === "bn" || savedLanguage === "en") language = savedLanguage;
    savedLocationId = localStorage.getItem("institute-location") || "";
  } catch (error) {
    // Language preference remains usable when browser storage is disabled.
  }
  const branchContextEnabled = page === "admission" || page === "contact";
  const requestedLocationId = branchContextEnabled ? new URLSearchParams(window.location.search).get("branch") || "" : "";
  let activeLocationId = branchContextEnabled && locations.some(item => item.id === requestedLocationId)
    ? requestedLocationId
    : branchContextEnabled && locations.some(item => item.id === savedLocationId)
      ? savedLocationId
      : locations[0]?.id || "";
  if (locations.some(item => item.id === requestedLocationId)) {
    try { localStorage.setItem("institute-location", requestedLocationId); } catch (error) { /* Continue without persistence. */ }
  }
  document.addEventListener("keydown", event => {
    const menuButton = document.getElementById("menu-button");
    if (event.key === "Escape") {
      closeOpenMenu();
      return;
    }
    if (event.key !== "Tab" || menuButton?.getAttribute("aria-expanded") !== "true") return;
    const links = document.querySelectorAll("#primary-nav a[href], #primary-nav button:not([disabled])");
    if (!links.length) return;
    const first = links[0];
    const last = links[links.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  const tr = key => window.I18N[language][key] || key;
  const text = value => value && typeof value === "object" ? (value[language] || value.bn || value.en || "") : (value == null ? "" : String(value));
  const esc = value => String(value == null ? "" : value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  let brand = "";
  let address = "";
  let location = "";
  let phone = "";
  let whatsapp = "";
  let email = "";
  let hours = "";
  let facebook = "";
  let maps = "";
  let payment = {};
  let hasWhatsApp = false;
  let hasPhone = false;
  let hasEmail = false;
  let safeFacebook = "";
  const fillSite = value => String(value)
    .replaceAll("[প্রতিষ্ঠানের নাম]", site.nameBn || "ডেমো প্রতিষ্ঠান")
    .replaceAll("[Institute name]", site.nameEn || "Demo institute")
    .replaceAll("[এলাকা, শহর]", site.areaBn || "ডেমো এলাকা")
    .replaceAll("[area, city]", site.areaEn || "Demo area");
  const updateHeaderOffset = () => {
    const headerElement = document.querySelector(".site-header");
    if (!headerElement) return;
    headerElement.style.setProperty("--header-bottom", `${Math.ceil(headerElement.getBoundingClientRect().bottom)}px`);
  };
  window.addEventListener("resize", updateHeaderOffset, { passive: true });
  const label = key => esc(fillSite(tr(key)));
  function setActiveLocation(locationId) {
    if (!locations.some(item => item.id === locationId) || locationId === activeLocationId) return;
    activeLocationId = locationId;
    try { localStorage.setItem("institute-location", locationId); } catch (error) { /* Continue without persistence. */ }
    const url = new URL(window.location.href);
    url.searchParams.set("branch", locationId);
    window.history.replaceState(null, "", url);
    refreshContext();
    render();
  }
  const validPhone = value => /^\+?[0-9][0-9\s()-]{6,23}$/.test(value || "");
  const phoneLink = value => `tel:${String(value || "").replace(/[^\d+]/g, "")}`;
  const waLinkFor = (number, message) => `https://wa.me/${encodeURIComponent(String(number || "").replace(/\D/g, ""))}?text=${encodeURIComponent(message || "")}`;
  const waLink = message => waLinkFor(whatsapp, message);
  const hasPhoto = path => typeof path === "string" && /^images\/[a-zA-Z0-9._/-]+\.(?:webp|jpe?g|png|gif|avif)$/i.test(path) && !path.includes("..");
  const httpsUrl = value => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" ? url : null;
    } catch (error) {
      return null;
    }
  };
  const normalizeMapsInput = value => {
    const raw = String(value ?? "").trim();
    const match = raw.match(/<iframe\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/is);
    return (match ? match[2] : raw)
      .replace(/&amp;/gi, "&")
      .replace(/^["']+|["']+$/g, "")
      .trim();
  };
  const safeFacebookLink = value => {
    const url = httpsUrl(value);
    return url && (url.hostname === "facebook.com" || url.hostname.endsWith(".facebook.com") || url.hostname === "fb.me") ? url.href : "";
  };
  const safeMapsLink = value => {
    const url = httpsUrl(normalizeMapsInput(value));
    if (!url) return "";
    const googleMapsHost = /^(?:(?:www|maps)\.)?google\.(?:com|[a-z]{2,3}(?:\.[a-z]{2})?)$/i.test(url.hostname);
    const hasMapsPath = url.pathname.toLowerCase().startsWith("/maps");
    return url.hostname === "maps.app.goo.gl"
      || (url.hostname === "goo.gl" && hasMapsPath)
      || (url.hostname === "maps.google.com" && (hasMapsPath || url.pathname === "/"))
      || (googleMapsHost && hasMapsPath)
      ? url.href
      : "";
  };
  const safeMapsEmbedUrl = value => {
    const url = httpsUrl(normalizeMapsInput(value));
    return url
      && url.hostname === "www.google.com"
      && url.pathname === "/maps/embed"
      && url.searchParams.has("pb")
      ? url.href
      : "";
  };
  const mapsEmbedFor = item => safeMapsEmbedUrl(item.mapsEmbed) || safeMapsEmbedUrl(item.maps);
  function refreshContext() {
    const activeLocation = locations.find(item => item.id === activeLocationId) || null;
    brand = language === "bn" ? site.nameBn : site.nameEn;
    location = activeLocation ? text(activeLocation.area) : (language === "bn" ? site.areaBn || "ডেমো এলাকা" : site.areaEn || "Demo area");
    address = activeLocation ? text(activeLocation.address) : (language === "bn" ? site.addressBn : site.addressEn);
    phone = activeLocation ? activeLocation.phone || "" : site.phone || "";
    whatsapp = activeLocation ? activeLocation.whatsapp || "" : site.whatsapp || "";
    email = activeLocation ? activeLocation.email || "" : site.email || "";
    hours = activeLocation ? text(activeLocation.hours) : (language === "bn" ? site.hoursBn : site.hoursEn);
    facebook = activeLocation ? activeLocation.facebook || "" : site.facebook || "";
    maps = activeLocation ? activeLocation.maps || "" : site.maps || "";
    payment = activeLocation
      ? {
          bkash: activeLocation.bkash || "",
          nagad: activeLocation.nagad || "",
          instructionsBn: activeLocation.paymentInstructions?.bn || "",
          instructionsEn: activeLocation.paymentInstructions?.en || ""
        }
      : site.payment || {};
    hasWhatsApp = /^\d{10,15}$/.test(String(whatsapp));
    hasPhone = validPhone(phone);
    hasEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email));
    safeFacebook = safeFacebookLink(facebook);
  }
  refreshContext();
  const initials = () => brand.replace(/[\[\]]/g, "").trim().slice(0, 2) || "শি";
  const rowsForCurrentLocation = key => branchContextEnabled
    ? (dataFor[key] || []).filter(item => !item.locationId || item.locationId === activeLocationId)
    : (dataFor[key] || []);
  const image = (path, alt, className = "", caption = "") => hasPhoto(path)
    ? `<button class="image-viewer-trigger ${esc(className)}-trigger" type="button" data-image-viewer data-image-alt="${esc(alt)}" data-image-caption="${esc(text(caption))}" aria-label="${esc(tr("viewImage"))}: ${esc(alt)}"><img class="${esc(className)}" src="${esc(path)}" alt="" loading="lazy" decoding="async"></button>`
    : `<div class="photo-placeholder ${esc(className)}" role="img" aria-label="${esc(alt)}"><span>${esc(tr("imagePlaceholder"))}</span><small>${esc(tr("imageHint"))}</small></div>`;
  function header() {
    const headerBottom = 63 + (page === "admission" && locations.length > 1 ? 48 : 0) + (site.demoMode ? 25 : 0);
    const nav = pages.map(key => `<a href="${pageFiles[key]}"${key === page ? ' aria-current="page"' : ""}>${label({ home: "navHome", about: "navAbout", courses: "navCourses", batches: "navBatches", results: "navResults", teachers: "navTeachers", events: "navEvents", admission: "navAdmission", notices: "navNotices", contact: "navContact" }[key])}</a>`).join("");
    return `<header class="site-header" style="--header-bottom:${headerBottom}px"><div class="wrap header-inner">
      <a class="brand-lockup" href="index.php" aria-label="${esc(brand)}"><span class="brand-mark" aria-hidden="true">${esc(initials())}</span><span class="brand-name">${esc(brand)}<small>${esc(text(site.instituteType) || (language === "bn" ? "ডেমো প্রতিষ্ঠান" : "Demo institute"))}</small></span></a>
      <button class="nav-scrim" id="nav-scrim" type="button" aria-label="${esc(tr("closeMenu"))}" tabindex="-1"></button>
      <div class="primary-nav" id="primary-nav" role="dialog" aria-modal="true" aria-label="${esc(tr("menuTitle"))}" aria-hidden="true"><div class="drawer-topline"><p class="menu-heading">${esc(tr("menuTitle"))}</p><button class="drawer-close" id="menu-close" type="button" aria-label="${esc(tr("closeMenu"))}">×</button></div><div class="drawer-brand"><span>21</span><div><strong>${esc(brand)}</strong><small>LEARNING / ARCHIVE</small></div></div><nav class="nav-link-list" aria-label="${language === "bn" ? "প্রধান নেভিগেশন" : "Main navigation"}">${nav}</nav><div class="menu-tools"><span>${esc(tr("languageMenuLabel"))}</span><button class="language-toggle" id="language-toggle" type="button" lang="${language === "bn" ? "en" : "bn"}">${esc(language === "bn" ? "English" : "বাংলা")}<span aria-hidden="true"> ↗</span></button></div><a class="nav-admission" href="admission.php">${label("admission")}<span aria-hidden="true"> ↗</span></a></div>
    </div>${page === "admission" && locations.length > 1 ? `<div class="wrap location-picker-row"><label id="public-location-label" for="public-location-select">${esc(tr("locationPicker"))}</label><select id="public-location-select" aria-labelledby="public-location-label">${locations.map(item => `<option value="${esc(item.id)}"${item.id === activeLocationId ? " selected" : ""}>${esc(text(item.name))} · ${esc(text(item.area))}</option>`).join("")}</select></div>` : ""}${site.demoMode ? `<div class="demo-ribbon"><span class="demo-dot" aria-hidden="true"></span>${esc(tr("demoBanner"))}</div>` : ""}</header>`;
  }

  function footer() {
    const contactLinks = [
      hasPhone ? `<li><a href="${esc(phoneLink(phone))}">${esc(phone)}</a></li>` : "",
      hasWhatsApp ? `<li><a href="${esc(waLink(""))}" target="_blank" rel="noopener noreferrer">WhatsApp</a></li>` : "",
      hasEmail ? `<li><a href="mailto:${esc(email)}">${esc(email)}</a></li>` : "",
      safeFacebook ? `<li><a href="${esc(safeFacebook)}" rel="noopener noreferrer">${esc(tr("facebook"))}</a></li>` : ""
    ].filter(Boolean).join("");
    const contactContent = contactLinks.length
      ? `<ul>${contactLinks}</ul>`
      : `<p class="footer-contact-note">${esc(tr("footerDemoContact"))}</p>`;
    return `<footer class="site-footer"><div class="wrap footer-shell">
      <div class="footer-lead"><p class="footer-kicker">${esc(tr("footerContact"))} / PATHSHALA 21</p><a class="footer-brand" href="index.php">${esc(brand)}<span aria-hidden="true">.</span></a><p>${esc(tr("footerIntro"))}</p><a class="footer-contact-link" href="contact.php">${esc(tr("navContact"))}<span aria-hidden="true">↗</span></a></div>
      <div class="footer-directory"><div class="footer-pages"><h2>${esc(tr("footerPages"))}</h2><ul>${pages.map(key => `<li><a href="${pageFiles[key]}">${label({ home: "navHome", about: "navAbout", courses: "navCourses", batches: "navBatches", results: "navResults", teachers: "navTeachers", events: "navEvents", admission: "navAdmission", notices: "navNotices", contact: "navContact" }[key])}</a></li>`).join("")}</ul></div><div class="footer-connect"><h2>${esc(tr("footerContact"))}</h2>${contactContent}</div></div>
    </div><div class="wrap footer-bottom"><span>© ${new Date().getFullYear()} ${esc(brand)}</span><span>${esc(tr(site.demoMode ? "footerNote" : "footerLiveNote"))}</span></div></footer>
    ${hasWhatsApp ? `<a class="floating-contact" href="${esc(waLink(""))}" target="_blank" rel="noopener noreferrer" aria-label="${esc(tr("contactWhatsApp"))}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 11.5a8.4 8.4 0 0 1-12.4 7.4L4 20l1.2-3.4A8.4 8.4 0 1 1 20 11.5Z"/><path d="M8.2 8.4c.3-.6.7-.5 1-.5.2 0 .4 0 .5.4l.7 1.6c.1.3.1.5-.1.7l-.5.6c-.2.2-.2.4 0 .6.4.7 1 1.3 1.7 1.7.2.1.4.1.6-.1l.6-.7c.2-.2.4-.2.7-.1l1.5.7c.3.1.4.3.4.5 0 .3-.1.7-.5 1-.4.4-1 .6-1.6.5-1-.2-2.2-.8-3.3-1.8-1-.9-1.7-2.1-1.9-3.1-.1-.8.1-1.5.5-2Z"/></svg><span>${esc(tr("contactWhatsApp"))}</span></a>` : ""}
    <button class="menu-tab" id="menu-button" type="button" aria-label="${esc(tr("menu"))}" aria-expanded="false" aria-controls="primary-nav"><span>MENU</span></button>
    <dialog class="image-lightbox" id="image-lightbox" aria-label="${esc(tr("imageViewerTitle"))}"><button type="button" class="image-lightbox-close" aria-label="${esc(tr("closeImage"))}">×</button><img id="image-lightbox-image" alt=""><p id="image-lightbox-caption"></p></dialog>`;
  }

  function pageIntro(title, description, eyebrow) {
    return `<section class="page-intro"><div class="wrap"><p class="eyebrow">${esc(eyebrow || brand)}</p><h1>${esc(title)}</h1><p class="intro-copy">${esc(description)}</p></div></section>`;
  }

  function emptyState(message) {
    return `<div class="empty-state"><span class="empty-rule" aria-hidden="true"></span><p>${esc(message)}</p></div>`;
  }

  function noticeMarkup(notice, index) {
    const date = new Date(`${notice.date || ""}T00:00:00`);
    const dateText = Number.isNaN(date.getTime()) ? esc(notice.date || "") : new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric" }).format(date);
    const recent = index === 0 && !Number.isNaN(date.getTime()) && Math.abs(Date.now() - date.getTime()) / 86400000 <= 14;
    const photo = hasPhoto(notice.photo)
      ? `<figure class="notice-photo">${image(notice.photo, text(notice.alt) || text(notice.title) || tr("resultPhoto"), "notice-image", notice.caption)}${text(notice.caption) ? `<figcaption>${esc(text(notice.caption))}</figcaption>` : ""}</figure>`
      : "";
    return `<article class="entry notice-entry"><span class="dot" aria-hidden="true"></span><div class="paper"><div class="meta"><b>•</b> <time datetime="${esc(notice.date || "")}">${dateText}</time><span class="entry-number">${String(index + 1).padStart(2, "0")}</span></div><h2>${esc(text(notice.title))}</h2>${notice.body ? `<p>${esc(text(notice.body))}</p>` : ""}${photo}${recent ? `<span class="tag">${esc(tr("new"))}</span>` : ""}</div></article>`;
  }

  function notices(limit) {
    const sorted = [...rowsForCurrentLocation("notices")].filter(item => item && item.title).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const visible = Number.isInteger(limit) ? sorted.slice(0, limit) : sorted;
    return visible.length ? `<div class="timeline notice-timeline">${visible.map(noticeMarkup).join("")}</div>` : emptyState(tr("noNotices"));
  }

  function programmeItems(limit) {
    const items = dataFor.programmes.filter(item => item && item.name);
    if (!items.length) return emptyState(tr("unavailable"));
    return `<div class="timeline programme-timeline">${items.slice(0, limit || items.length).map((item, index) => `<article class="entry programme-entry">
      <span class="dot" aria-hidden="true"></span><div class="paper"><div class="meta"><b>${esc(text(item.level) || tr("level"))}</b><span class="entry-number">${String(index + 1).padStart(2, "0")}</span></div><h2>${esc(text(item.name))}</h2>${item.details ? `<p>${esc(text(item.details))}</p>` : ""}<div class="programme-tags"><span class="tag">${esc(tr("duration"))}: ${esc(text(item.duration) || tr("notSet"))}</span><span class="tag">${esc(tr("fee"))}: ${esc(text(item.fee) || tr("notSet"))}</span></div></div>
    </article>`).join("")}</div>`;
  }

  function batchRows(items) {
    return items.map(item => `<tr><td data-label="${esc(tr("class"))}">${esc(text(item.className) || tr("notSet"))}</td><td data-label="${esc(tr("days"))}">${esc(text(item.days) || tr("notSet"))}</td><td data-label="${esc(tr("time"))}">${esc(text(item.time) || tr("notSet"))}</td><td data-label="${esc(tr("teacher"))}">${esc(text(item.teacher) || tr("notSet"))}</td><td data-label="${esc(tr("seats"))}">${esc(item.seatsLeft == null ? tr("notSet") : item.seatsLeft)}</td></tr>`).join("");
  }

  function batchTable(limit) {
    const batches = rowsForCurrentLocation("batches").filter(item => item && item.className);
    if (!batches.length) return emptyState(tr("noBatches"));
    const items = Number.isInteger(limit) ? batches.slice(0, limit) : batches;
    return `<div class="table-frame"><table class="schedule-table"><thead><tr>${["class", "days", "time", "teacher", "seats"].map(key => `<th scope="col">${esc(tr(key))}</th>`).join("")}</tr></thead><tbody>${batchRows(items)}</tbody></table></div>`;
  }

  function eventList(limit) {
    const items = dataFor.events.filter(item => item && item.title).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const visible = Number.isInteger(limit) ? items.slice(0, limit) : items;
    if (!visible.length) return "";
    return `<div class="event-list">${visible.map(item => {
      const date = new Date(`${item.date || ""}T00:00:00`);
      const dateText = Number.isNaN(date.getTime()) ? item.date || "" : new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric" }).format(date);
      return `<article class="about-event"><time datetime="${esc(item.date || "")}">${esc(dateText)}</time><div><h3>${esc(text(item.title))}</h3>${text(item.body) ? `<p>${esc(text(item.body))}</p>` : ""}${hasPhoto(item.photo) ? `<figure>${image(item.photo, text(item.alt) || text(item.title), "event-photo", item.caption)}${text(item.caption) ? `<figcaption>${esc(text(item.caption))}</figcaption>` : ""}</figure>` : ""}</div></article>`;
    }).join("")}</div>`;
  }

  function eventsSection(limit, home = false) {
    const items = dataFor.events.filter(item => item && item.title);
    if (!items.length) return "";
    const content = eventList(limit);
    return home
      ? `<section class="home-section events-section"><div class="wrap section-head"><div><p class="eyebrow">${esc(tr("eventsTitle"))}</p><h2>${esc(tr("homeEvents"))}</h2></div><a class="text-link" href="events.php">${esc(tr("allEvents"))} ↗</a></div><div class="wrap">${content}</div></section>`
      : `<section class="about-events"><div class="section-head"><div><p class="eyebrow">${esc(tr("eventsTitle"))}</p><h2>${esc(tr("eventsTitle"))}</h2></div><a class="text-link" href="events.php">${esc(tr("allEvents"))} ↗</a></div>${content}</section>`;
  }

  function eventGalleryCards(items) {
    if (!items.length) return emptyState(tr("noEventPhotos"));
    return `<div class="event-gallery-grid">${items.map(item => {
      const branch = locations.find(locationItem => locationItem.id === item.locationId);
      const date = new Date(`${item.date || ""}T00:00:00`);
      const dateText = Number.isNaN(date.getTime()) ? item.date || "" : new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric" }).format(date);
      return `<article class="event-gallery-card" data-event-location="${esc(item.locationId || "")}" data-event-year="${esc(String(item.date || "").slice(0, 4))}"><figure>${image(item.photo, text(item.alt) || text(item.title), "event-gallery-photo", item.caption)}${text(item.caption) ? `<figcaption>${esc(text(item.caption))}</figcaption>` : ""}</figure><div class="event-gallery-copy"><div class="event-gallery-meta"><time datetime="${esc(item.date || "")}">${esc(dateText)}</time><span>${esc(branch ? text(branch.name) : tr("allBranchesLabel"))}</span></div><h2>${esc(text(item.title))}</h2>${text(item.body) ? `<p>${esc(text(item.body))}</p>` : ""}</div></article>`;
    }).join("")}</div>`;
  }

  function eventsPage() {
    const items = dataFor.events.filter(item => item && item.title && hasPhoto(item.photo))
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const years = [...new Set(items.map(item => String(item.date || "").slice(0, 4)).filter(year => /^\d{4}$/.test(year)))].sort((a, b) => b.localeCompare(a));
    const branchOptions = locations.map(item => `<option value="${esc(item.id)}">${esc(text(item.name))} · ${esc(text(item.area))}</option>`).join("");
    return `${pageIntro(tr("eventsTitle"), tr("eventsIntro"), brand)}<section class="page-section"><div class="wrap"><div class="filter-row event-filter-row"><div class="filter-field"><label id="event-location-label" for="event-location-filter">${esc(tr("locationPicker"))}</label><select id="event-location-filter" aria-labelledby="event-location-label"><option value="">${esc(tr("allBranchesLabel"))}</option>${branchOptions}</select></div><div class="filter-field"><label id="event-year-label" for="event-year-filter">${esc(tr("year"))}</label><select id="event-year-filter" aria-labelledby="event-year-label"><option value="">${esc(tr("allYears"))}</option>${years.map(year => `<option value="${esc(year)}">${esc(year)}</option>`).join("")}</select></div></div><div id="event-gallery" aria-live="polite">${eventGalleryCards(items)}</div></div></section>`;
  }

  function resultCards(items) {
    if (!items.length) return emptyState(tr("noResults"));
    return `<div class="honour-grid">${items.map(item => `<article class="honour-card">
      ${hasPhoto(item.photo) ? `<figure class="honour-photo-frame">${image(item.photo, text(item.alt) || text(item.name) || tr("resultPhoto"), "honour-photo", item.caption)}${text(item.caption) ? `<figcaption>${esc(text(item.caption))}</figcaption>` : ""}</figure>` : `<div class="honour-seal" aria-hidden="true">${esc(String(item.year || "—"))}</div>`}
      <div class="honour-detail"><p class="eyebrow">${esc(text(item.exam) || tr("result"))} · ${esc(item.year || "")}</p><h3>${esc(text(item.name) || tr("student"))}</h3><p class="honour-score">${esc(text(item.result) || tr("notSet"))}</p></div>
    </article>`).join("")}</div>`;
  }

  function teacherCards() {
    const teachers = rowsForCurrentLocation("teachers").filter(item => item && item.name);
    if (!teachers.length) return emptyState(tr("noTeachers"));
    return `<div class="teacher-list">${teachers.map(item => `<article class="teacher-row">${hasPhoto(item.photo) ? `<figure class="teacher-photo-frame">${image(item.photo, text(item.alt) || text(item.name) || tr("teacherPhoto"), "teacher-photo", item.caption)}${text(item.caption) ? `<figcaption>${esc(text(item.caption))}</figcaption>` : ""}</figure>` : `<div class="teacher-avatar" aria-hidden="true"><span>${esc(text(item.name).slice(0, 1))}</span><small>${esc(text(item.subject))}</small></div>`}<div><p class="eyebrow">${esc(text(item.subject) || tr("teacher"))}</p><h3>${esc(text(item.name))}</h3><p class="teacher-experience">${esc(tr("experience"))}: ${esc(text(item.experience) || tr("notSet"))}</p>${item.quote ? `<blockquote>“${esc(text(item.quote))}”</blockquote>` : ""}</div></article>`).join("")}</div>`;
  }

  function homePhotoGallery() {
    const photos = dataFor.homePhotos.filter(item => item && hasPhoto(item.photo));
    if (!photos.length) return "";
    return `<section class="home-section home-photo-gallery"><div class="wrap">
      <div class="section-head"><div><p class="eyebrow">${esc(tr("homeGalleryEyebrow"))}</p><h2>${esc(tr("homeGalleryTitle"))}</h2></div><div class="home-gallery-controls"><button type="button" data-home-gallery-step="-1" aria-controls="home-photo-track" aria-label="${esc(tr("previousPhotos"))}">←</button><button type="button" data-home-gallery-step="1" aria-controls="home-photo-track" aria-label="${esc(tr("nextPhotos"))}">→</button></div></div>
      <div class="home-photo-track" id="home-photo-track" role="region" aria-label="${esc(tr("homeGalleryTitle"))}" tabindex="0">${photos.map(item => {
        const caption = text(item.caption);
        const alt = text(item.alt) || caption || tr("homeGalleryTitle");
        return `<figure class="home-gallery-card">${image(item.photo, alt, "home-gallery-photo", caption)}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ""}</figure>`;
      }).join("")}</div>
      <p class="home-gallery-hint">${esc(tr("homeGalleryIntro"))}</p>
    </div></section>`;
  }

  function homePage() {
    const homeSections = site.homeSections || {};
    const storyPhoto = hasPhoto(site.imageHome)
      ? image(site.imageHome, tr("imagePlaceholder"), "hero-photo")
      : `<div class="hero-illustration" role="img" aria-label="${esc(tr("homeArtAlt"))}">
          <svg viewBox="0 0 680 440" aria-hidden="true" focusable="false">
            <rect width="680" height="440" fill="#e9e3d3"/>
            <path d="M0 342h680v98H0z" fill="#ef543e"/>
            <path d="M28 0h624v342H28z" fill="#f4f1e7"/>
            <path d="M57 50h152v132H57z" fill="#c9e64d" stroke="#171916" stroke-width="4"/>
            <path d="M133 50v132M57 116h152" stroke="#f4f1e7" stroke-width="8"/>
            <path d="M237 48h382v190H237z" fill="#171916"/>
            <path d="M251 62h354v162H251z" fill="#303832"/>
            <path d="M280 99h88m-88 25h120m-120 25h76" stroke="#f4f1e7" stroke-width="4" stroke-linecap="round"/>
            <path d="m477 167 34-37 34 37m-17-18 17 18" fill="none" stroke="#c9e64d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M0 344h680" stroke="#171916" stroke-width="4"/>
            <path d="M128 284h352l30 25H100z" fill="#ef543e" stroke="#171916" stroke-width="3"/>
            <path d="M148 309h15v76h-15m318-76h15v76h-15" fill="none" stroke="#171916" stroke-width="8"/>
            <path d="M186 263h86v17h-86z" fill="#c9e64d" stroke="#171916" stroke-width="2"/>
            <path d="M197 247h82v16h-82z" fill="#fbfaf4" stroke="#171916" stroke-width="2"/>
            <path d="M197 291h82" stroke="#171916" stroke-width="2"/>
            <path d="M550 257v82m-24-63q24-34 48 0m-40 11q16-18 32 0" fill="none" stroke="#303832" stroke-width="7" stroke-linecap="round"/>
            <path d="M516 338h68" stroke="#171916" stroke-width="7" stroke-linecap="round"/>
            <circle cx="91" cy="234" r="12" fill="#ef543e"/>
            <path d="M91 246v48m-19-24h38m-19 0-18 30m18-30 18 30" stroke="#171916" stroke-width="7" stroke-linecap="round"/>
          </svg>
        </div>`;
    return `<section class="home-hero"><div class="wrap hero-grid"><div class="hero-copy"><p class="eyebrow">${esc(location)} · ${esc(text(site.instituteType))}</p><h1>${esc(brand)}<span class="hero-period">.</span></h1><p class="hero-lead">${esc(fillSite(language === "bn" ? site.homeLeadBn || tr("homeLead") : site.homeLeadEn || tr("homeLead")))}</p><div class="hero-actions"><a class="button button-dark" href="courses.php">${esc(tr("viewCourses"))}</a><a class="text-link" href="admission.php">${esc(tr("askAdmission"))}<span aria-hidden="true"> ↗</span></a></div><p class="hero-address"><span class="pin-dot" aria-hidden="true"></span>${esc(address || tr("notSet"))}</p></div><figure class="hero-figure">${storyPhoto}<figcaption>${esc(text(site.imageHomeCaption) || tr("homeArtCaption"))}</figcaption></figure><div class="hero-index" aria-hidden="true"><span>21</span><small>LEARNING<br>TOGETHER</small></div></div></section>
      ${homePhotoGallery()}
      ${homeSections.notices === false ? "" : `<section class="home-section notice-section"><div class="wrap section-head"><div><p class="eyebrow">${esc(tr("noticesTitle"))}</p><h2>${esc(tr("homeNotices"))}</h2></div><a class="text-link" href="notices.php">${esc(tr("allNotices"))} ↗</a></div><div class="wrap notice-list">${notices(3)}</div></section>`}
      ${homeSections.events === false ? "" : eventsSection(3, true)}
      ${homeSections.courses === false ? "" : `<section class="home-section courses-section"><div class="wrap section-head"><div><p class="eyebrow">${esc(brand)}</p><h2>${esc(tr("homeCourses"))}</h2></div><p>${esc(tr("courseIntro"))}</p></div><div class="wrap">${programmeItems(3)}</div><div class="wrap section-action"><a class="text-link" href="courses.php">${esc(tr("navCourses"))} ↗</a></div></section>`}
      ${homeSections.batches === false ? "" : `<section class="home-section schedule-section"><div class="wrap section-head"><div><p class="eyebrow">${esc(tr("batchesTitle"))}</p><h2>${esc(tr("homeBatch"))}</h2></div><p>${esc(tr("homeBatchIntro"))}</p></div><div class="wrap">${batchTable(4)}<div class="section-action"><a class="text-link" href="batches.php">${esc(tr("seeSchedule"))} ↗</a></div></div></section>`}
      ${homeSections.results === false ? "" : `<section class="home-section honour-section"><div class="wrap honour-intro"><p class="eyebrow">${esc(tr("resultsTitle"))}</p><h2>${esc(tr("homeResults"))}</h2><p>${esc(tr("homeResultsIntro"))}</p><a class="text-link" href="results.php">${esc(tr("viewResults"))} ↗</a></div><div class="wrap">${resultCards(dataFor.results.slice(0, 3))}</div></section>`}`;
  }

  function aboutPage() {
    const blocks = dataFor.aboutSections.filter(item => item && (text(item.title) || text(item.body) || hasPhoto(item.photo)));
    const blockMarkup = blocks.length ? `<section class="about-content-list" aria-label="${esc(tr("aboutSectionsTitle"))}">${blocks.map(item => {
      const title = text(item.title);
      const body = text(item.body);
      const caption = text(item.caption);
      const hasText = Boolean(title || body);
      return `<article class="about-content-block${hasText ? "" : " about-photo-only"}">${hasText ? `<div><p class="eyebrow">${esc(tr("aboutSectionsTitle"))}</p>${title ? `<h2>${esc(title)}</h2>` : ""}${body ? `<p>${esc(body)}</p>` : ""}</div>` : ""}${hasPhoto(item.photo) ? `<figure>${image(item.photo, text(item.alt) || title || caption || tr("aboutImage"), "about-block-photo", caption)}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ""}</figure>` : ""}</article>`;
    }).join("")}</section>` : "";
    const eventMarkup = eventsSection();
    return `${pageIntro(tr("aboutTitle"), tr("aboutIntro"), brand)}<section class="page-section"><div class="wrap about-grid"><div><p class="eyebrow">${esc(tr("navAbout"))}</p><h2>${esc(brand)}</h2><p class="long-copy">${esc(fillSite(language === "bn" ? site.aboutBn : site.aboutEn))}</p><p class="editor-note">${esc(tr("localNote"))}</p><a class="button button-dark" href="contact.php">${esc(tr("navContact"))}</a></div><figure class="about-figure">${image(site.imageAbout, tr("aboutImage"), "about-photo", site.imageAboutCaption)}<figcaption>${esc(text(site.imageAboutCaption) || tr("aboutImage"))}</figcaption></figure></div><div class="wrap">${blockMarkup}${eventMarkup}</div></section>`;
  }

  function coursesPage() {
    return `${pageIntro(tr("coursesTitle"), tr("coursesIntro"), brand)}<section class="page-section"><div class="wrap">${programmeItems()}<div class="section-action"><a class="button button-dark" href="admission.php">${esc(tr("askAdmission"))}</a></div></div></section>`;
  }

  function batchesPage() {
    return `${pageIntro(tr("batchesTitle"), tr("batchesIntro"), brand)}<section class="page-section"><div class="wrap">${batchTable()}</div></section>`;
  }

  function resultsPage() {
    const years = [...new Set(dataFor.results.map(item => String(item.year || "")).filter(Boolean))].sort((a, b) => b.localeCompare(a));
    const exams = [...new Set(dataFor.results.map(item => text(item.exam)).filter(Boolean))];
    return `${pageIntro(tr("resultsTitle"), tr("resultsIntro"), brand)}<section class="page-section"><div class="wrap"><div class="filter-row"><div class="filter-field"><label id="result-year-label" for="result-year">${esc(tr("year"))}</label><select id="result-year" aria-labelledby="result-year-label"><option value="">${esc(tr("allYears"))}</option>${years.map(year => `<option value="${esc(year)}">${esc(year)}</option>`).join("")}</select></div><div class="filter-field"><label id="result-exam-label" for="result-exam">${esc(tr("exam"))}</label><select id="result-exam" aria-labelledby="result-exam-label"><option value="">${esc(tr("allExams"))}</option>${exams.map(exam => `<option value="${esc(exam)}">${esc(exam)}</option>`).join("")}</select></div></div><div id="result-wall" aria-live="polite">${resultCards(dataFor.results)}</div></div></section>`;
  }

  function teachersPage() {
    return `${pageIntro(tr("teachersTitle"), tr("teachersIntro"), brand)}<section class="page-section"><div class="wrap">${teacherCards()}</div></section>`;
  }

  function admissionPage() {
    const courseOptions = dataFor.programmes.map(item => `<option value="${esc(text(item.name))}">${esc(text(item.name))}</option>`).join("");
    const waMessage = language === "bn" ? `ভর্তি সম্পর্কে জানতে চাই — ${brand}` : `Admission enquiry — ${brand}`;
    const activeLocationName = text(locations.find(item => item.id === activeLocationId)?.name);
    return `${pageIntro(tr("admissionTitle"), tr("admissionIntro"), brand)}<section class="page-section"><div class="wrap form-layout"><div class="form-aside"><p class="eyebrow">${esc(tr("navAdmission"))}</p><h2>${esc(tr("formTitle"))}</h2><p>${esc(tr("formNote"))}</p><dl class="contact-facts">${hasPhone ? `<div><dt>${esc(tr("phone"))}</dt><dd><a href="${esc(phoneLink(phone))}">${esc(phone)}</a></dd></div>` : ""}<div><dt>${esc(tr("address"))}</dt><dd>${esc(address || tr("notSet"))}</dd></div></dl>${hasWhatsApp ? `<a class="button button-outline" id="admission-whatsapp" href="${esc(waLink(waMessage))}" target="_blank" rel="noopener noreferrer">${esc(tr("sendWhatsApp"))}</a>` : ""}</div>
      <form class="enquiry-form" id="enquiry-form" method="post" action="admission-submit.php" target="admission-response" accept-charset="UTF-8"><h2>${esc(tr("formTitle"))}</h2><input type="hidden" name="language" value="${esc(language)}"><input type="hidden" name="locationId" value="${esc(activeLocationId)}"><input type="hidden" name="locationName" value="${esc(activeLocationName)}"><div class="field-grid">
        <label>${esc(tr("studentName"))} <span aria-hidden="true">*</span><input name="studentName" autocomplete="name" required maxlength="120"></label>
        <label>${esc(tr("guardianName"))}<input name="guardianName" autocomplete="name" maxlength="120"></label>
        <label>${esc(tr("mobile"))} <span aria-hidden="true">*</span><input name="mobile" type="tel" autocomplete="tel" inputmode="tel" required maxlength="30" pattern="[+0-9() -]{8,30}"></label>
        <div class="field-select"><label id="admission-course-label" for="admission-course">${esc(tr("className"))} <span aria-hidden="true">*</span></label>${courseOptions ? `<select id="admission-course" name="course" aria-labelledby="admission-course-label" required><option value="">${esc(tr("noCoursesOption"))}</option>${courseOptions}</select>` : `<input id="admission-course" name="course" aria-labelledby="admission-course-label" required maxlength="120">`}</div>
        <label class="field-wide">${esc(tr("message"))}<textarea name="message" rows="4" maxlength="1200"></textarea></label>
        <label class="honeypot" aria-hidden="true">${esc(tr("honeypot"))}<input name="website" tabindex="-1" autocomplete="off"></label>
      </div><button class="button button-dark" type="submit">${esc(tr("submitEnquiry"))}</button><p class="form-status" id="form-status" role="status" aria-live="polite"></p><p class="form-privacy">${esc(tr("formNote"))}</p></form>
      <iframe name="admission-response" id="admission-response" class="form-response" title="Admission response"></iframe></div></section>`;
  }

  function noticesPage() {
    return `${pageIntro(tr("noticesTitle"), tr("noticesIntro"), brand)}<section class="page-section"><div class="wrap notice-list">${notices()}</div></section>`;
  }

  function refreshEventGallery() {
    const locationFilter = document.getElementById("event-location-filter")?.value || "";
    const yearFilter = document.getElementById("event-year-filter")?.value || "";
    const items = dataFor.events.filter(item => item && item.title && hasPhoto(item.photo)
      && (!locationFilter || !item.locationId || item.locationId === locationFilter)
      && (!yearFilter || String(item.date || "").startsWith(yearFilter)))
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const gallery = document.getElementById("event-gallery");
    if (gallery) gallery.innerHTML = eventGalleryCards(items);
  }

  function paymentBlock() {
    const values = [["bkash", payment.bkash], ["nagad", payment.nagad]]
      .filter(([, value]) => /^\d{11}$/.test(String(value || "")));
    const instructions = language === "bn" ? payment.instructionsBn : payment.instructionsEn;
    const details = values.length
      ? `<div class="payment-list">${values.map(([key, value]) => `<div class="payment-row"><div><span>${esc(tr(key))}</span><strong>${esc(value)}</strong></div><button type="button" class="copy-button" data-copy="${esc(value)}">${esc(tr("copy"))}</button></div>`).join("")}</div>`
      : `<div class="payment-unavailable"><span aria-hidden="true">DEMO</span><p>${esc(tr("noPayment"))}</p></div>`;
    return `<section class="payment-section"><div class="wrap payment-layout"><div><p class="eyebrow">${esc(tr("contactTitle"))}</p><h2>${esc(tr("paymentTitle"))}</h2><p>${esc(values.length ? instructions || tr("paymentNote") : tr("noPayment"))}</p>${values.length ? `<p class="payment-note">${esc(tr("paymentNote"))}</p>` : ""}</div>${details}</div></section>`;
  }

  function contactPage() {
    const mapLinkLocation = locations.find(item => item.id === activeLocationId && safeMapsLink(item.maps))
      || locations.find(item => safeMapsLink(item.maps))
      || null;
    const mapLocation = locations.find(item => item.id === activeLocationId && mapsEmbedFor(item))
      || locations.find(item => mapsEmbedFor(item))
      || null;
    const mapLinkName = mapLinkLocation ? text(mapLinkLocation.name) || text(mapLinkLocation.area) : "";
    const mapLocationName = mapLocation ? text(mapLocation.name) || text(mapLocation.area) : "";
    const mapLink = mapLinkLocation
      ? `<a class="button button-outline" href="${esc(safeMapsLink(mapLinkLocation.maps))}" target="_blank" rel="noopener noreferrer">${esc(tr("mapLink"))} · ${esc(mapLinkName)}</a>`
      : "";
    const mapPreview = mapLocation
      ? `<section class="contact-map-section"><div class="wrap"><div class="section-head"><div><p class="eyebrow">${esc(tr("mapPreview"))}</p><h2>${esc(mapLocationName)}</h2></div></div><div class="contact-map-frame"><iframe src="${esc(mapsEmbedFor(mapLocation))}" title="${esc(`${mapLocationName} — ${tr("mapPreview")}`)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div></div></section>`
      : "";
    const phoneFact = hasPhone ? `<div><dt>${esc(tr("phone"))}</dt><dd><a href="${esc(phoneLink(phone))}">${esc(phone)}</a></dd></div>` : "";
    const emailFact = hasEmail ? `<div><dt>${esc(tr("email"))}</dt><dd><a href="mailto:${esc(email)}">${esc(email)}</a></dd></div>` : "";
    const openingHours = fillSite(hours);
    const contactNote = hasPhone || hasWhatsApp || hasEmail || safeFacebook || mapLinkLocation || mapLocation ? "" : `<p class="contact-demo-note">${esc(tr("contactNoInfo"))}</p>`;
    const branchCards = locations.length > 1 ? `<section class="branch-directory"><div class="section-head"><div><p class="eyebrow">${esc(tr("locationsTitle"))}</p><h2>${esc(tr("allLocations"))}</h2></div></div><div class="branch-card-list">${locations.map(item => {
      const branchName = text(item.name);
      const branchArea = text(item.area);
      const branchAddress = text(item.address);
      const branchPhone = item.phone && validPhone(item.phone) ? `<a href="${esc(phoneLink(item.phone))}">${esc(tr("phone"))}: ${esc(item.phone)}</a>` : "";
      const branchEmail = item.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.email) ? `<a href="mailto:${esc(item.email)}">${esc(item.email)}</a>` : "";
      const branchWhatsApp = /^\d{10,15}$/.test(String(item.whatsapp || "")) ? `<a href="${esc(waLinkFor(item.whatsapp, ""))}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : "";
      const branchMap = safeMapsLink(item.maps);
      return `<article class="branch-card"><p class="eyebrow">${esc(branchArea)}</p><h3>${esc(branchName)}</h3><p>${esc(branchAddress)}</p><div class="branch-card-links">${branchPhone}${branchEmail}${branchWhatsApp}${branchMap ? `<a href="${esc(branchMap)}" target="_blank" rel="noopener noreferrer">${esc(tr("mapLink"))} ↗</a>` : ""}</div><button type="button" class="button button-outline" data-location-select="${esc(item.id)}" aria-pressed="${item.id === activeLocationId}">${esc(item.id === activeLocationId ? tr("selectedLocation") : tr("selectLocation"))}</button></article>`;
    }).join("")}</div></section>` : "";
    return `${pageIntro(tr("contactTitle"), tr("contactIntro"), brand)}<section class="page-section"><div class="wrap contact-layout"><div><p class="eyebrow">${esc(tr("contactTitle"))}</p><h2>${esc(brand)}</h2><dl class="contact-facts"><div><dt>${esc(tr("address"))}</dt><dd>${esc(address || tr("notSet"))}</dd></div>${phoneFact}${emailFact}${openingHours ? `<div><dt>${esc(tr("hours"))}</dt><dd>${esc(openingHours)}</dd></div>` : ""}</dl>${contactNote}<div class="hero-actions">${mapLink}${hasWhatsApp ? `<a class="button button-dark" href="${esc(waLink(""))}" target="_blank" rel="noopener noreferrer">${esc(tr("contactWhatsApp"))}</a>` : ""}</div></div><aside class="location-card"><p class="eyebrow">${esc(tr("address"))}</p><h3>${esc(location)}</h3><p>${esc(address || tr("notSet"))}</p>${safeFacebook ? `<a class="text-link" href="${esc(safeFacebook)}" target="_blank" rel="noopener noreferrer">${esc(tr("facebook"))} ↗</a>` : ""}</aside></div>${mapPreview}<div class="wrap">${branchCards}</div></section>${paymentBlock()}`;
  }

  const renderers = { home: homePage, about: aboutPage, courses: coursesPage, batches: batchesPage, results: resultsPage, teachers: teachersPage, events: eventsPage, admission: admissionPage, notices: noticesPage, contact: contactPage };

  function updateSeo() {
    const title = fillSite(tr(pageTitleKeys[page] || "seoHomeTitle"));
    const description = fillSite(tr(descriptionKeys[page] || "descHome"));
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", description);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", title);
    document.querySelector('meta[property="og:description"]')?.setAttribute("content", description);
    const schema = {
      "@context": "https://schema.org",
      "@type": "EducationalOrganization",
      "name": brand,
      "description": description,
      "telephone": hasPhone ? phone : undefined,
      "email": hasEmail ? email : undefined,
      "address": {
        "@type": "PostalAddress",
        "streetAddress": address || undefined,
        "addressLocality": location || undefined,
        "addressCountry": "BD"
      },
      "sameAs": [facebook, maps].filter(Boolean)
    };
    document.getElementById("organization-schema")?.remove();
    const script = document.createElement("script");
    script.id = "organization-schema";
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(schema);
    document.head.append(script);
  }

  function bindPageActions() {
    const menuButton = document.getElementById("menu-button");
    const nav = document.getElementById("primary-nav");
    const navScrim = document.getElementById("nav-scrim");
    const setMenuOpen = open => {
      if (open) updateHeaderOffset();
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.setAttribute("aria-label", tr(open ? "closeMenu" : "menu"));
      nav.classList.toggle("is-open", open);
      navScrim.classList.toggle("is-visible", open);
      nav.setAttribute("aria-hidden", String(!open));
      menuButton.querySelector("span").textContent = open ? "CLOSE" : "MENU";
      document.querySelector(".site-header")?.classList.toggle("menu-open", open);
      document.documentElement.classList.toggle("menu-is-open", open);
      document.body.classList.toggle("menu-is-open", open);
      if (open) {
        nav.scrollTop = 0;
        nav.querySelector(".drawer-close")?.focus({ preventScroll: true });
      }
    };
    closeOpenMenu = () => {
      if (menuButton?.getAttribute("aria-expanded") !== "true") return;
      setMenuOpen(false);
      menuButton.focus();
    };
    menuButton?.addEventListener("click", () => {
      const open = menuButton.getAttribute("aria-expanded") !== "true";
      setMenuOpen(open);
    });
    navScrim?.addEventListener("click", () => closeOpenMenu());
    document.getElementById("menu-close")?.addEventListener("click", () => closeOpenMenu());
    nav?.querySelectorAll("a").forEach(link => link.addEventListener("click", () => setMenuOpen(false)));
    document.getElementById("public-location-select")?.addEventListener("change", event => setActiveLocation(event.target.value));

    const imageLightbox = document.getElementById("image-lightbox");
    const lightboxImage = document.getElementById("image-lightbox-image");
    const lightboxCaption = document.getElementById("image-lightbox-caption");
    const closeLightbox = () => imageLightbox?.close();
    document.getElementById("main-content").onclick = event => {
      const galleryStep = event.target.closest("[data-home-gallery-step]");
      if (galleryStep) {
        const track = document.getElementById("home-photo-track");
        if (track) {
          const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
          track.scrollBy({ left: Number(galleryStep.dataset.homeGalleryStep) * track.clientWidth * 0.85, behavior: reducedMotion ? "auto" : "smooth" });
        }
        return;
      }
      const locationButton = event.target.closest("[data-location-select]");
      if (locationButton) {
        setActiveLocation(locationButton.dataset.locationSelect);
        return;
      }
      const button = event.target.closest("[data-image-viewer]");
      if (!button) return;
      const source = button.querySelector("img");
      if (!source || !imageLightbox || !lightboxImage) return;
      lightboxImage.src = source.currentSrc || source.src;
      lightboxImage.alt = button.dataset.imageAlt || "";
      lightboxCaption.textContent = button.dataset.imageCaption || button.dataset.imageAlt || "";
      imageLightbox.showModal();
    };
    imageLightbox?.querySelector(".image-lightbox-close")?.addEventListener("click", closeLightbox);
    imageLightbox?.addEventListener("click", event => {
      if (event.target === imageLightbox) closeLightbox();
    });

    document.getElementById("language-toggle")?.addEventListener("click", () => {
      const menuWasOpen = document.getElementById("menu-button")?.getAttribute("aria-expanded") === "true";
      language = language === "bn" ? "en" : "bn";
      try { localStorage.setItem("institute-language", language); } catch (error) { /* Continue without persistence. */ }
      render();
      if (menuWasOpen) {
        document.getElementById("menu-button")?.click();
        document.getElementById("language-toggle")?.focus();
      }
    });

    const yearFilter = document.getElementById("result-year");
    const examFilter = document.getElementById("result-exam");
    const refreshResults = () => {
      const year = yearFilter.value;
      const exam = examFilter.value;
      const filtered = dataFor.results.filter(item => (!year || String(item.year) === year) && (!exam || text(item.exam) === exam));
      document.getElementById("result-wall").innerHTML = resultCards(filtered);
    };
    yearFilter?.addEventListener("change", refreshResults);
    examFilter?.addEventListener("change", refreshResults);
    document.getElementById("event-location-filter")?.addEventListener("change", refreshEventGallery);
    document.getElementById("event-year-filter")?.addEventListener("change", refreshEventGallery);

    document.querySelectorAll("[data-copy]").forEach(button => button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copy);
        button.textContent = tr("copied");
      } catch (error) {
        const input = document.createElement("textarea");
        input.value = button.dataset.copy;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.append(input);
        input.select();
        const copied = document.execCommand("copy");
        input.remove();
        button.textContent = copied ? tr("copied") : button.dataset.copy;
      }
    }));

    const form = document.getElementById("enquiry-form");
    if (form) {
      const status = document.getElementById("form-status");
      const iframe = document.getElementById("admission-response");
      let pending = false;
      let responseTimer;
      iframe.addEventListener("load", () => {
        if (pending) status.textContent = language === "bn" ? "জমা দেওয়া হচ্ছে…" : "Submitting…";
      });
      window.addEventListener("message", event => {
        if (event.source !== iframe.contentWindow || !event.data || event.data.type !== "institute-form-result") return;
        pending = false;
        window.clearTimeout(responseTimer);
        status.textContent = event.data.ok
          ? tr("formSent")
          : event.data.errorCode === "rate_limited"
            ? tr("formRateLimited")
            : event.data.errorCode === "invalid"
              ? tr("formInvalid")
              : event.data.errorCode === "storage"
                ? tr("formStorageError")
              : tr("formSubmitFailed");
        if (event.data.ok) form.reset();
      });
      form.addEventListener("submit", event => {
        if (!form.action) {
          event.preventDefault();
          status.textContent = tr("formSubmitFailed");
          return;
        }
        pending = true;
        status.textContent = "";
        window.clearTimeout(responseTimer);
        responseTimer = window.setTimeout(() => {
          if (!pending) return;
          pending = false;
          status.textContent = tr("formSubmitFailed");
        }, 15000);
      });
      const whatsappButton = document.getElementById("admission-whatsapp");
      whatsappButton?.addEventListener("click", event => {
        const values = new FormData(form);
        const entries = [
          `${tr("studentName")}: ${values.get("studentName") || ""}`,
          `${tr("guardianName")}: ${values.get("guardianName") || ""}`,
          `${tr("mobile")}: ${values.get("mobile") || ""}`,
          `${tr("className")}: ${values.get("course") || ""}`,
          `${tr("locationPicker")}: ${values.get("locationName") || ""}`,
          `${tr("message")}: ${values.get("message") || ""}`
        ].filter(line => !line.endsWith(": "));
        if (!hasWhatsApp) {
          event.preventDefault();
          status.textContent = tr("notSet");
          return;
        }
        whatsappButton.href = waLink(entries.join("\n"));
      });
    }
  }

  function render() {
    refreshContext();
    document.documentElement.lang = language;
    document.documentElement.dir = "ltr";
    const themeColor = /^#[0-9a-f]{6}$/i.test(site.color || "") ? site.color : "#ef543e";
    document.documentElement.style.setProperty("--accent", themeColor);
    const accentDark = `#${themeColor.slice(1).match(/.{2}/g).map(channel => Math.round(parseInt(channel, 16) * 0.72).toString(16).padStart(2, "0")).join("")}`;
    document.documentElement.style.setProperty("--accent-dark", accentDark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColor);
    document.getElementById("site-header").innerHTML = header();
    updateHeaderOffset();
    document.getElementById("main-content").innerHTML = (renderers[page] || homePage)();
    document.getElementById("site-footer").innerHTML = footer();
    window.enhanceCustomSelects?.(document);
    if (branchContextEnabled && activeLocationId) {
      document.querySelectorAll("#site-header a[href], #main-content a[href], #site-footer a[href]").forEach(link => {
        const destination = new URL(link.href, window.location.href);
        if (destination.origin === window.location.origin && /\/(?:admission|contact)\.php$/.test(destination.pathname)) {
          destination.searchParams.set("branch", activeLocationId);
          link.href = destination.href;
        }
      });
    }
    document.querySelectorAll("[data-i18n]").forEach(element => { element.textContent = tr(element.dataset.i18n); });
    updateSeo();
    bindPageActions();
  }

  render();
})();
