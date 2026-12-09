(() => {
  "use strict";

  const form = document.getElementById("admin-editor");
  if (!form) return;
  const adminApiBase = new URL(window.ADMIN_API_BASE || "./", window.location.href);
  const adminApiUrl = endpoint => new URL(endpoint, adminApiBase).href;

  const sections = [...document.querySelectorAll("[data-admin-pane]")];
  const navigation = [...document.querySelectorAll("[data-admin-target]")];
  const activeSectionInput = document.getElementById("active-section");
  const title = document.getElementById("admin-current-title");
  const eyebrow = document.getElementById("admin-current-eyebrow");
  const sidebar = document.getElementById("admin-sidebar");
  const menuButton = document.getElementById("admin-menu-button");
  const menuScrim = document.getElementById("admin-menu-scrim");
  const pages = Object.fromEntries(sections.map(section => [section.dataset.adminPane, section]));
  const pageLabels = Object.fromEntries(navigation.map(button => [button.dataset.adminTarget, button.querySelector("span")?.textContent || ""]));
  const locationScopedSections = new Set(["batches", "notices", "teachers", "events"]);

  function setMenuOpen(open) {
    const wasOpen = sidebar.classList.contains("is-open");
    sidebar.classList.toggle("is-open", open);
    document.body.classList.toggle("admin-menu-open", open);
    menuScrim.classList.toggle("is-visible", open);
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Menu বন্ধ করুন" : "Menu খুলুন");
    sidebar.inert = !open;
    if (open) {
      sidebar.querySelector("#admin-nav-search")?.focus();
    } else if (wasOpen && sidebar.contains(document.activeElement)) {
      menuButton.focus();
    }
  }

  setMenuOpen(false);
  function showSection(id) {
    if (!pages[id]) return;
    for (const section of sections) {
      const active = section.dataset.adminPane === id;
      section.hidden = !active;
      section.classList.toggle("is-active", active);
    }
    for (const button of navigation) {
      const active = button.dataset.adminTarget === id;
      button.classList.toggle("is-active", active);
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
    activeSectionInput.value = id;
    title.textContent = id === "dashboard"
      ? pageLabels[id]
      : document.querySelector(`[data-admin-pane="${CSS.escape(id)}"] .admin-section-heading h3`)?.textContent
        || (id === "home" ? "হোমপেজ" : `${pageLabels[id] || ""} সম্পাদনা`);
    if (eyebrow) eyebrow.textContent = id === "dashboard" ? "YOUR CONTROL CENTER" : "CONTENT EDITOR";
    form.querySelector(".admin-save-top").hidden = id === "inbox" || id === "dashboard";
    document.querySelector(".admin-location-context")?.toggleAttribute("hidden", !locationScopedSections.has(id));
    setMenuOpen(false);
  }

  const navSearch = document.getElementById("admin-nav-search");
  const navEmpty = document.getElementById("admin-nav-empty");
  navSearch?.addEventListener("input", () => {
    const query = navSearch.value.trim().toLocaleLowerCase();
    let visibleCount = 0;
    for (const button of navigation) {
      const visible = button.textContent.toLocaleLowerCase().includes(query);
      button.hidden = !visible;
      if (visible) visibleCount++;
    }
    document.querySelectorAll("[data-admin-nav-group]").forEach(group => {
      group.hidden = !navigation.some(button => button.dataset.adminGroup === group.dataset.adminNavGroup && !button.hidden);
    });
    if (navEmpty) navEmpty.hidden = visibleCount > 0;
  });

  navigation.forEach(button => button.addEventListener("click", () => showSection(button.dataset.adminTarget)));
  document.querySelectorAll("[data-dashboard-target]").forEach(button => {
    button.addEventListener("click", () => showSection(button.dataset.dashboardTarget));
  });
  menuButton?.addEventListener("click", () => setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true"));
  document.getElementById("admin-sidebar-close")?.addEventListener("click", () => setMenuOpen(false));
  menuScrim?.addEventListener("click", () => setMenuOpen(false));
  showSection(activeSectionInput.value);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
      setMenuOpen(false);
      return;
    }
    if (event.key !== "Tab" || menuButton.getAttribute("aria-expanded") !== "true") return;
    const focusable = [...sidebar.querySelectorAll("button:not([disabled]), input:not([disabled]), a[href]")];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  const schema = window.ADMIN_LIST_SCHEMAS || {};
  const content = window.ADMIN_CONTENT || {};
  const locations = content.locations || [];
  const locationContext = document.getElementById("admin-location-context");
  const locationContextValue = document.getElementById("location-context-value");
  const scopedLists = new Set(["batches", "notices", "teachers", "events"]);
  window.enhanceCustomSelects?.(document);

  document.addEventListener("paste", event => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !/\[(?:maps|mapsEmbed)\]$/.test(input.name)) return;
    const pasted = event.clipboardData?.getData("text/plain") || "";
    const match = pasted.match(/<iframe\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/is);
    const url = (match ? match[2] : pasted)
      .replace(/&amp;/gi, "&")
      .replace(/^["']+|["']+$/g, "")
      .trim();
    if (!url || url === pasted) return;
    event.preventDefault();
    input.value = url;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });

  function applyLocationContext() {
    const selectedLocation = locationContext?.value || "";
    if (locationContextValue) locationContextValue.value = selectedLocation;
    for (const listName of scopedLists) {
      document.querySelectorAll(`[data-list-editor="${CSS.escape(listName)}"] .admin-record`).forEach(card => {
        card.hidden = Boolean(selectedLocation && card.dataset.locationId && card.dataset.locationId !== selectedLocation);
      });
    }
  }
  locationContext?.addEventListener("change", applyLocationContext);
  const csrfToken = form.querySelector('input[name="csrf"]')?.value || "";
  const scrollPosition = document.getElementById("scroll-position");
  const passwordScrollPosition = document.getElementById("password-scroll-position");
  const imageLibrary = document.getElementById("image-library");
  const mediaStatus = document.getElementById("media-status");
  const mediaUploadInput = document.getElementById("media-upload-input");
  const mediaUploadQueue = document.getElementById("media-upload-queue");
  const mediaUploadSubmit = document.getElementById("media-upload-submit");
  const imageLightbox = document.getElementById("admin-image-lightbox");
  const confirmDialog = document.getElementById("admin-confirm-dialog");
  const lightboxImage = document.getElementById("admin-image-lightbox-image");
  const lightboxCaption = document.getElementById("admin-image-lightbox-caption");
  let lastImageInput = null;
  let pendingUploads = [];
  let nextPendingUploadId = 0;
  let mediaUploadInProgress = false;
  const openImagePreview = image => {
    if (!image?.src || !imageLightbox || !lightboxImage || !lightboxCaption) return;
    lightboxImage.src = image.currentSrc || image.src;
    lightboxImage.alt = image.alt || "";
    lightboxCaption.textContent = image.alt || image.src.split("/").pop();
    imageLightbox.showModal();
  };
  document.addEventListener("click", event => {
    const image = event.target.closest("[data-admin-image-zoom]");
    if (image) openImagePreview(image);
  });
  document.addEventListener("keydown", event => {
    const image = event.target.closest?.("[data-admin-image-zoom]");
    if (image && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openImagePreview(image);
    }
  });
  imageLightbox?.querySelector(".admin-image-lightbox-close")?.addEventListener("click", () => imageLightbox.close());
  imageLightbox?.addEventListener("click", event => {
    if (event.target === imageLightbox) imageLightbox.close();
  });
  function confirmAction(message) {
    if (!confirmDialog) throw new Error("Confirmation dialog is unavailable.");
    confirmDialog.querySelector("[data-confirm-message]").textContent = message;
    confirmDialog.showModal();
    return new Promise(resolve => {
      confirmDialog.addEventListener("close", () => resolve(confirmDialog.returnValue === "confirm"), { once: true });
    });
  }
  document.addEventListener("click", async event => {
    const button = event.target.closest("[data-delete-admission]");
    if (!button) return;
    event.preventDefault();
    if (!await confirmAction(button.dataset.confirmMessage || "এই আবেদনটি মুছে ফেলবেন?")) return;
    const deleteForm = document.getElementById("delete-admission-form");
    const idField = document.getElementById("delete-admission-id");
    if (!deleteForm || !idField) throw new Error("Admission delete form is unavailable.");
    idField.value = button.dataset.deleteAdmission;
    deleteForm.requestSubmit();
  });
  document.addEventListener("focusin", event => {
    if (event.target.matches?.("[data-image-path]")) lastImageInput = event.target;
  });

  function assignImage(path) {
    if (!lastImageInput?.isConnected) {
      if (mediaStatus) mediaStatus.textContent = "ছবি বসানোর ঘরটি বেছে নিয়ে আবার এখানে আসুন।";
      return;
    }
    lastImageInput.value = path;
    lastImageInput.dispatchEvent(new Event("input", { bubbles: true }));
    previewImage(lastImageInput);
    const pane = lastImageInput.closest("[data-admin-pane]");
    if (pane) showSection(pane.dataset.adminPane);
    lastImageInput.focus();
    if (mediaStatus) mediaStatus.textContent = "ছবিটি নির্বাচিত হয়েছে। Save চাপলে public page-এ দেখা যাবে।";
  }

  function previewImage(input) {
    const wrapper = input.parentElement;
    const preview = wrapper?.querySelector(".admin-image-preview");
    const clearButton = wrapper?.querySelector(".admin-image-clear");
    const value = input.value.trim();
    if (preview) {
      preview.src = value ? `../${value}` : "";
      preview.hidden = !value;
    }
    if (clearButton) clearButton.hidden = !value;
  }

  function makeMediaCard(path, bytes = 0, uses = 0) {
    const card = document.createElement("article");
    card.className = "admin-media-card";
    card.dataset.mediaPath = path;
    const image = document.createElement("img");
    image.src = `../${path}`;
    image.alt = "ডেমো ছবি";
    image.loading = "lazy";
    image.dataset.adminImageZoom = "";
    image.tabIndex = 0;
    image.setAttribute("role", "button");
    image.setAttribute("aria-label", "ছবিটি বড় করে দেখুন");
    const info = document.createElement("div");
    info.className = "admin-media-info";
    const filename = document.createElement("strong");
    filename.textContent = path.split("/").pop();
    const details = document.createElement("span");
    details.textContent = `${Math.ceil(bytes / 1024)} KB · ${uses}টি জায়গায় ব্যবহৃত`;
    info.append(filename, details);
    const actions = document.createElement("div");
    actions.className = "admin-media-actions-row";
    const use = document.createElement("button");
    use.type = "button";
    use.className = "admin-use-image";
    use.textContent = "ব্যবহার করুন";
    use.addEventListener("click", () => assignImage(path));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "admin-remove-button";
    remove.textContent = "মুছুন";
    remove.addEventListener("click", () => deleteImage(path, card));
    actions.append(use, remove);
    card.append(image, info, actions);
    return card;
  }

  function addImageToLibrary(path, bytes) {
    if (!imageLibrary || imageLibrary.querySelector(`[data-media-path="${CSS.escape(path)}"]`)) return;
    imageLibrary.querySelector("#media-empty")?.remove();
    imageLibrary.prepend(makeMediaCard(path, bytes));
  }

  async function readApiResponse(response) {
    const body = await response.text();
    let result;
    try {
      result = JSON.parse(body);
    } catch {
      if (response.redirected) {
        throw new Error("Admin session শেষ হয়েছে। পেজ refresh করে আবার login করুন।");
      }
      if (response.headers.get("content-type")?.includes("text/html") || body.trimStart().startsWith("<")) {
        const responsePath = new URL(response.url).pathname;
        throw new Error(`Admin API ${responsePath} থেকে JSON-এর বদলে HTML page এসেছে (HTTP ${response.status})। Admin page-এর URL/path যাচাই করুন; সমস্যা থাকলে hosting-এর PHP error log দেখুন।`);
      }
      throw new Error(`Server থেকে সঠিক JSON response পাওয়া যায়নি (HTTP ${response.status})।`);
    }
    if (!result || typeof result !== "object" || Array.isArray(result)) {
      throw new Error(`Server-এর JSON response format সঠিক নয় (HTTP ${response.status})।`);
    }
    return result;
  }

  async function uploadImage(file, input, status) {
    if (!file) return null;
    if (status) status.textContent = "ছবি upload হচ্ছে…";
    const body = new FormData();
    body.append("image", file);
    try {
      const response = await fetch(adminApiUrl("upload.php"), { method: "POST", headers: { "X-CSRF-Token": csrfToken }, body, credentials: "same-origin" });
      const result = await readApiResponse(response);
      if (!response.ok) throw new Error(result.error || "ছবি upload করা যায়নি।");
      if (typeof result.path !== "string" || !/^images\/[A-Za-z0-9._/-]+\.(?:webp|jpe?g|png|gif|avif)$/i.test(result.path) || result.path.includes("..")) {
        throw new Error("সার্ভার থেকে ছবির সঠিক path পাওয়া যায়নি।");
      }
      if (input) {
        input.value = result.path;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        previewImage(input);
      }
      addImageToLibrary(result.path, file.size);
      if (status) status.textContent = "ছবি host-এ upload হয়েছে। Save চাপলে public page-এ যুক্ত হবে।";
      return result.path;
    } catch (error) {
      if (status) status.textContent = error.message || "ছবি upload করা যায়নি।";
      return null;
    }
  }

  async function deleteImage(path, card) {
    if (!await confirmAction("এই ছবি মুছবেন? ব্যবহার করা সব জায়গা থেকেও ছবিটি সরবে।")) return;
    if (mediaStatus) mediaStatus.textContent = "ছবি মুছছে…";
    const body = new FormData();
    body.append("path", path);
    try {
      const response = await fetch(adminApiUrl("delete-image.php"), { method: "POST", headers: { "X-CSRF-Token": csrfToken }, body, credentials: "same-origin" });
      const result = await readApiResponse(response);
      if (!response.ok) throw new Error(result.error || "ছবি মোছা যায়নি।");
      document.querySelectorAll("[data-image-path]").forEach(input => {
        if (input.value === path) {
          input.value = "";
          previewImage(input);
        }
      });
      card.remove();
      if (!imageLibrary.querySelector(".admin-media-card")) {
        const empty = document.createElement("p");
        empty.className = "admin-empty";
        empty.id = "media-empty";
        empty.textContent = "এখনো কোনো ছবি upload করা হয়নি।";
        imageLibrary.append(empty);
      }
      if (mediaStatus) mediaStatus.textContent = `${result.removedReferences}টি ব্যবহার থেকে ছবি সরিয়ে মুছে ফেলা হয়েছে।`;
    } catch (error) {
      if (mediaStatus) mediaStatus.textContent = error.message || "ছবি মোছা যায়নি।";
    }
  }

  function addImageControls(input) {
    if (input.dataset.imageControls === "true") return;
    input.dataset.imageControls = "true";
    const parent = input.parentElement;
    if (!parent) return;
    const actions = document.createElement("div");
    actions.className = "admin-image-actions";
    const uploadButton = document.createElement("button");
    uploadButton.type = "button";
    uploadButton.className = "admin-image-upload-button";
    uploadButton.textContent = "ছবি upload";
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "image/jpeg,image/png,image/webp,image/gif,image/avif";
    fileInput.className = "visually-hidden";
    const clearButton = document.createElement("button");
    clearButton.type = "button";
    clearButton.className = "admin-image-clear";
    clearButton.textContent = "ছবি সরান";
    const preview = document.createElement("img");
    preview.className = "admin-image-preview";
    preview.alt = "নির্বাচিত demo ছবি";
    preview.hidden = true;
    preview.dataset.adminImageZoom = "";
    preview.tabIndex = 0;
    preview.setAttribute("role", "button");
    preview.setAttribute("aria-label", "নির্বাচিত ছবিটি বড় করে দেখুন");
    const status = document.createElement("span");
    status.className = "admin-image-status";
    uploadButton.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      uploadImage(file, input, status).finally(() => { fileInput.value = ""; });
    });
    input.addEventListener("input", () => previewImage(input));
    clearButton.addEventListener("click", () => {
      input.value = "";
      previewImage(input);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    actions.append(uploadButton, clearButton, fileInput);
    parent.append(actions, preview, status);
    previewImage(input);
  }

  document.querySelectorAll("[data-image-path]").forEach(addImageControls);
  document.getElementById("media-upload-trigger")?.addEventListener("click", () => mediaUploadInput?.click());
  function renderUploadQueue() {
    if (!mediaUploadQueue) return;
    mediaUploadQueue.replaceChildren();
    for (const item of pendingUploads) {
      const card = document.createElement("article");
      card.className = "admin-upload-preview";
      const image = document.createElement("img");
      image.src = item.previewUrl;
      image.alt = item.file.name;
      image.loading = "lazy";
      const details = document.createElement("div");
      details.className = "admin-upload-preview-info";
      const filename = document.createElement("strong");
      filename.textContent = item.file.name;
      const size = document.createElement("span");
      size.textContent = `${Math.ceil(item.file.size / 1024)} KB`;
      details.append(filename, size);
      if (item.error) {
        const error = document.createElement("span");
        error.className = "admin-upload-preview-error";
        error.textContent = item.error;
        details.append(error);
      }
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "admin-remove-button";
      remove.textContent = "বাদ দিন";
      remove.disabled = mediaUploadInProgress;
      remove.addEventListener("click", () => {
        if (mediaUploadInProgress) return;
        URL.revokeObjectURL(item.previewUrl);
        pendingUploads = pendingUploads.filter(entry => entry.id !== item.id);
        renderUploadQueue();
      });
      card.append(image, details, remove);
      mediaUploadQueue.append(card);
    }
    if (mediaUploadSubmit) {
      mediaUploadSubmit.disabled = mediaUploadInProgress || pendingUploads.length === 0;
      mediaUploadSubmit.textContent = mediaUploadInProgress
        ? "ছবি upload হচ্ছে…"
        : pendingUploads.length
          ? `নির্বাচিত ${pendingUploads.length}টি ছবি host-এ upload`
          : "নির্বাচিত ছবি host-এ upload";
    }
  }
  mediaUploadInput?.addEventListener("change", () => {
    const files = [...(mediaUploadInput.files || [])];
    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);
    const knownFiles = new Set(pendingUploads.map(item => `${item.file.name}:${item.file.size}:${item.file.lastModified}`));
    const rejected = [];
    for (const file of files) {
      const key = `${file.name}:${file.size}:${file.lastModified}`;
      if (knownFiles.has(key)) continue;
      if (file.size > 8 * 1024 * 1024) {
        rejected.push(`${file.name}: ৮ MB-এর বেশি`);
        continue;
      }
      if (file.type && !allowedTypes.has(file.type)) {
        rejected.push(`${file.name}: অসমর্থিত image format`);
        continue;
      }
      pendingUploads.push({ id: nextPendingUploadId++, file, previewUrl: URL.createObjectURL(file), error: "" });
      knownFiles.add(key);
    }
    mediaUploadInput.value = "";
    renderUploadQueue();
    if (mediaStatus) {
      const selected = pendingUploads.length ? `${pendingUploads.length}টি ছবি preview-তে আছে। অপ্রয়োজনীয় ছবি বাদ দিয়ে upload করুন.` : "কোনো uploadযোগ্য ছবি বাছা হয়নি।";
      mediaStatus.textContent = rejected.length ? `${selected} ${rejected.slice(0, 3).join(" · ")}${rejected.length > 3 ? " …" : ""}` : selected;
    }
  });
  mediaUploadSubmit?.addEventListener("click", async () => {
    if (mediaUploadInProgress || !pendingUploads.length) return;
    mediaUploadInProgress = true;
    renderUploadQueue();
    const batch = [...pendingUploads];
    const failures = [];
    let uploaded = 0;
    for (const [index, item] of batch.entries()) {
      if (!pendingUploads.some(entry => entry.id === item.id)) continue;
      item.error = "";
      if (mediaStatus) mediaStatus.textContent = `${index + 1}/${batch.length} · ${item.file.name} upload হচ্ছে…`;
      const path = await uploadImage(item.file, null, mediaStatus);
      if (path) {
        uploaded++;
        URL.revokeObjectURL(item.previewUrl);
        pendingUploads = pendingUploads.filter(entry => entry.id !== item.id);
      } else {
        item.error = mediaStatus?.textContent || "ছবি upload করা যায়নি।";
        failures.push(`${item.file.name}: ${item.error}`);
      }
      renderUploadQueue();
    }
    mediaUploadInProgress = false;
    renderUploadQueue();
    if (mediaStatus) {
      mediaStatus.textContent = failures.length
        ? `${uploaded}টি upload হয়েছে; ${failures.length}টি ব্যর্থ। ব্যর্থ ছবিগুলো queue-তে রেখে আবার চেষ্টা করুন: ${failures.slice(0, 3).join(" · ")}${failures.length > 3 ? " …" : ""}`
        : `${uploaded}টি ছবি host-এ upload হয়েছে। Library থেকে ব্যবহার করে content Save করুন।`;
    }
  });
  window.addEventListener("pagehide", () => pendingUploads.forEach(item => URL.revokeObjectURL(item.previewUrl)));
  renderUploadQueue();
  document.querySelectorAll("[data-use-image]").forEach(button => {
    button.addEventListener("click", () => assignImage(button.dataset.useImage));
  });
  document.querySelectorAll("[data-delete-image]").forEach(button => {
    button.addEventListener("click", () => deleteImage(button.dataset.deleteImage, button.closest(".admin-media-card")));
  });

  function makeTextField(listName, index, key, field, record, language) {
    const localized = field.type === "localized";
    const value = localized ? (record[key]?.[language] ?? "") : (record[key] ?? "");
    const inputName = localized
      ? `lists[${listName}][${index}][${key}][${language}]`
      : `lists[${listName}][${index}][${key}]`;
    const inputId = `${listName}-${index}-${key}${language ? `-${language}` : ""}`;
    const wrapper = document.createElement("div");
    wrapper.className = localized ? "record-language-field" : `record-field${field.long ? " record-field-wide" : ""}`;
    const label = document.createElement("label");
    label.htmlFor = inputId;
    label.textContent = localized ? (language === "bn" ? "বাংলা" : "English") : field.label;
    wrapper.append(label);

    let input;
    if (field.long) {
      input = document.createElement("textarea");
      input.rows = 3;
    } else if (field.type === "location") {
      input = document.createElement("select");
      const sharedOption = document.createElement("option");
      sharedOption.value = "";
      sharedOption.textContent = "সব শাখায়";
      input.append(sharedOption);
      for (const location of locations) {
        const option = document.createElement("option");
        option.value = location.id;
        option.textContent = location.name?.bn || location.id;
        input.append(option);
      }
    } else {
      input = document.createElement("input");
      if (field.type === "integer" || field.type === "nullableInteger") {
        input.type = "number";
        if (field.min !== undefined) input.min = String(field.min);
        if (field.max !== undefined) input.max = String(field.max);
        input.step = "1";
      } else if (field.type === "date") {
        input.type = "date";
      } else {
        input.type = ({ email: "email", url: "url", phone: "tel", whatsapp: "tel", paymentNumber: "tel" })[field.type] || "text";
        if (field.type === "whatsapp" || field.type === "paymentNumber") input.inputMode = "numeric";
        if (field.type === "mapsEmbed") input.inputMode = "url";
        if (field.type === "photo") input.placeholder = "images/name.webp";
        if (field.type === "slug" && value) input.readOnly = true;
      }
    }
    input.id = inputId;
    input.name = inputName;
    input.value = value == null ? "" : String(value);
    input.required = Boolean(field.required);
    if (field.type === "location") input.setAttribute("aria-label", field.label);
    if (field.type === "photo") input.dataset.imagePath = "";
    wrapper.append(input);
    if (field.type === "photo") addImageControls(input);
    if (input instanceof HTMLSelectElement) window.enhanceCustomSelect?.(input);
    return wrapper;
  }

  function recordLabelKey(listName) {
    return ({ locations: "name", programmes: "name", batches: "className", results: "name", notices: "title", teachers: "name", aboutSections: "title", homePhotos: "caption", events: "title" })[listName];
  }

  function recordTitle(listName, record, index) {
    const key = recordLabelKey(listName);
    const value = key ? record[key]?.bn || record[key]?.en : "";
    return value || (listName === "homePhotos" ? `হোমপেজের ছবি ${String(index + 1).padStart(2, "0")}` : `তথ্য ${String(index + 1).padStart(2, "0")}`);
  }

  function renderRecord(listName, index, record = {}, isNew = false) {
    const card = document.createElement("article");
    card.className = "admin-record";
    card.dataset.recordIndex = String(index);
    card.dataset.locationId = record.locationId || "";
    if (listName === "results") card.dataset.year = String(record.year || new Date().getFullYear());

    const header = document.createElement("div");
    header.className = "admin-record-header";
    const titleGroup = document.createElement("div");
    titleGroup.className = "admin-record-title-group";
    const recordNumber = document.createElement("strong");
    recordNumber.className = "admin-record-title";
    recordNumber.textContent = recordTitle(listName, record, index);
    const recordMeta = document.createElement("span");
    recordMeta.textContent = listName === "results" ? `${card.dataset.year} · ফলাফল` : `তথ্য ${String(index + 1).padStart(2, "0")}`;
    titleGroup.append(recordNumber, recordMeta);
    const actions = document.createElement("div");
    actions.className = "admin-record-actions";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "admin-record-toggle";
    toggle.textContent = isNew ? "বন্ধ করুন" : "সম্পাদনা";
    toggle.setAttribute("aria-expanded", String(isNew));
    const fields = document.createElement("div");
    fields.className = "record-fields";
    fields.hidden = !isNew;
    toggle.addEventListener("click", () => {
      const expanded = !fields.hidden;
      fields.hidden = expanded;
      toggle.setAttribute("aria-expanded", String(!expanded));
      toggle.textContent = expanded ? "সম্পাদনা" : "বন্ধ করুন";
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "admin-remove-button";
    remove.textContent = "মুছে ফেলুন";
    remove.setAttribute("aria-label", `${recordTitle(listName, record, index)} মুছে ফেলুন`);
    remove.addEventListener("click", () => {
      card.remove();
      updateCounts(listName);
      applyLocationContext();
      if (listName === "results") renderResultYearTabs();
    });
    actions.append(toggle, remove);
    header.append(titleGroup, actions);

    for (const [key, field] of Object.entries(schema[listName] || {})) {
      if (field.type === "localized") {
        const group = document.createElement("fieldset");
        group.className = `record-field record-group${field.long ? " record-field-wide" : ""}`;
        const legend = document.createElement("legend");
        legend.textContent = field.label;
        const translations = document.createElement("div");
        translations.className = "record-field-language";
        translations.append(
          makeTextField(listName, index, key, field, record, "bn"),
          makeTextField(listName, index, key, field, record, "en")
        );
        group.append(legend, translations);
        fields.append(group);
      } else {
        fields.append(makeTextField(listName, index, key, field, record, null));
      }
    }
    const titleField = fields.querySelector(`[name="lists[${listName}][${index}][${recordLabelKey(listName)}][bn]"], [name="lists[${listName}][${index}][${recordLabelKey(listName)}][en]"]`);
    titleField?.addEventListener("input", () => {
      recordNumber.textContent = titleField.value.trim() || `তথ্য ${String(index + 1).padStart(2, "0")}`;
      remove.setAttribute("aria-label", `${recordNumber.textContent} মুছে ফেলুন`);
    });
    const yearField = listName === "results" ? fields.querySelector(`[name="lists[results][${index}][year]"]`) : null;
    yearField?.addEventListener("change", () => {
      card.dataset.year = yearField.value || String(new Date().getFullYear());
      recordMeta.textContent = `${card.dataset.year} · ফলাফল`;
      renderResultYearTabs();
    });
    const focusField = listName === "results" ? titleField : fields.querySelector("input, textarea");
    focusField?.setAttribute("data-record-focus", "");
    if (scopedLists.has(listName)) {
      fields.querySelector(`[name="lists[${listName}][${index}][locationId]"]`)?.addEventListener("change", event => {
        card.dataset.locationId = event.target.value;
        applyLocationContext();
      });
    }
    card.append(header, fields);
    return card;
  }

  let activeResultYear = null;
  function renderResultYearTabs() {
    const tabs = document.querySelector("[data-results-year-tabs]");
    const editor = document.querySelector('[data-list-editor="results"]');
    if (!tabs || !editor) return;
    const years = [...new Set([...editor.querySelectorAll(".admin-record")].map(card => card.dataset.year).filter(year => /^\d{4}$/.test(year)))].sort((a, b) => Number(b) - Number(a));
    if (activeResultYear === null || !years.includes(activeResultYear)) {
      activeResultYear = years[0] || String(new Date().getFullYear());
    }
    tabs.replaceChildren();
    for (const year of years.length ? years : [activeResultYear]) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "results-year-tab";
      button.role = "tab";
      button.setAttribute("aria-selected", String(year === activeResultYear));
      button.tabIndex = year === activeResultYear ? 0 : -1;
      button.textContent = year;
      button.addEventListener("click", () => {
        activeResultYear = year;
        renderResultYearTabs();
      });
      tabs.append(button);
    }
    for (const card of editor.querySelectorAll(".admin-record")) {
      card.hidden = card.dataset.year !== activeResultYear;
    }
  }

  function updateCounts(listName) {
    const count = document.querySelectorAll(`[data-list-editor="${CSS.escape(listName)}"] .admin-record`).length;
    const countLabel = document.querySelector(`[data-record-count="${CSS.escape(listName)}"]`);
    if (countLabel) countLabel.textContent = `${count}টি item`;
    const navCount = document.querySelector(`[data-admin-target="${CSS.escape(listName)}"] small`);
    if (navCount) navCount.textContent = String(count);
  }

  for (const [listName, fields] of Object.entries(schema)) {
    const editor = document.querySelector(`[data-list-editor="${CSS.escape(listName)}"]`);
    if (!editor) continue;
    let nextIndex = 0;
    for (const [index, record] of (content[listName] || []).entries()) {
      editor.append(renderRecord(listName, index, record));
      nextIndex = index + 1;
    }
    if (listName === "results") {
      const ordered = [...editor.querySelectorAll(".admin-record")].sort((a, b) => Number(b.dataset.year) - Number(a.dataset.year));
      ordered.forEach(card => editor.append(card));
      renderResultYearTabs();
    }
    editor.dataset.nextIndex = String(nextIndex);
    if (nextIndex === 0) {
      const empty = document.createElement("p");
      empty.className = "admin-empty";
      empty.textContent = "এখনো কোনো তথ্য যোগ করা হয়নি। নতুন যোগ করুন বাটনে চাপুন।";
      editor.append(empty);
    }
    updateCounts(listName);
  }
  applyLocationContext();

  document.querySelectorAll("[data-add-record]").forEach(button => {
    button.addEventListener("click", () => {
      const listName = button.dataset.addRecord;
      const editor = document.querySelector(`[data-list-editor="${CSS.escape(listName)}"]`);
      if (!editor || !schema[listName]) return;
      editor.querySelector(".admin-empty")?.remove();
      const nextIndex = Number(editor.dataset.nextIndex || 0);
      editor.dataset.nextIndex = String(nextIndex + 1);
      let newRecord = {};
      if (listName === "results") {
        newRecord.year = Number(activeResultYear) || new Date().getFullYear();
      } else if (listName === "locations") {
        const usedIds = [...editor.querySelectorAll('input[name*="[id]"]')].map(input => input.value);
        let nextBranch = 1;
        while (usedIds.includes(`branch-${nextBranch}`)) nextBranch++;
        newRecord.id = `branch-${nextBranch}`;
      } else if (scopedLists.has(listName) && locationContext?.value) {
        newRecord.locationId = locationContext.value;
      }
      const card = renderRecord(listName, nextIndex, newRecord, true);
      if (listName === "results") {
        const firstForYear = [...editor.querySelectorAll(".admin-record")].find(item => item.dataset.year === card.dataset.year);
        editor.insertBefore(card, firstForYear || editor.firstChild);
        activeResultYear = card.dataset.year;
        renderResultYearTabs();
      } else {
        editor.prepend(card);
      }
      updateCounts(listName);
      card.querySelector("[data-record-focus]")?.focus({ preventScroll: true });
    });
  });
  form.addEventListener("submit", () => {
    if (scrollPosition) scrollPosition.value = String(window.scrollY);
    const buttons = form.querySelectorAll('button[type="submit"]');
    buttons.forEach(button => {
      button.disabled = true;
      button.textContent = "সেভ হচ্ছে…";
    });
  });
  document.getElementById("change-password-form")?.addEventListener("submit", () => {
    if (passwordScrollPosition) passwordScrollPosition.value = String(window.scrollY);
  });

  const savedScrollPosition = Number(scrollPosition?.value || passwordScrollPosition?.value || 0);
  if (savedScrollPosition > 0) {
    requestAnimationFrame(() => window.scrollTo({ top: savedScrollPosition, behavior: "instant" }));
  }
})();
