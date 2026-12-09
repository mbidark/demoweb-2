(() => {
  "use strict";

  const enhanced = new WeakMap();
  let nextId = 0;

  function close(wrapper, returnFocus = false) {
    const trigger = wrapper.querySelector(".custom-select-trigger");
    const popup = wrapper.querySelector(".custom-select-popup");
    if (!trigger || !popup || popup.hidden) return;
    popup.hidden = true;
    wrapper.classList.remove("is-open", "opens-up");
    trigger.setAttribute("aria-expanded", "false");
    if (returnFocus) trigger.focus();
  }

  function closeOthers(except) {
    document.querySelectorAll(".custom-select.is-open").forEach(wrapper => {
      if (wrapper !== except) close(wrapper);
    });
  }

  function enhance(select) {
    if (!(select instanceof HTMLSelectElement) || enhanced.has(select)) return;

    const wrapper = document.createElement("div");
    wrapper.className = "custom-select";
    const trigger = document.createElement("button");
    trigger.className = "custom-select-trigger";
    trigger.type = "button";
    trigger.setAttribute("role", "combobox");
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.disabled = select.disabled;

    const value = document.createElement("span");
    value.className = "custom-select-value";
    const caret = document.createElement("span");
    caret.className = "custom-select-caret";
    caret.setAttribute("aria-hidden", "true");
    trigger.append(value, caret);

    const popup = document.createElement("div");
    popup.className = "custom-select-popup";
    popup.setAttribute("role", "listbox");
    popup.hidden = true;
    const popupId = `custom-select-popup-${++nextId}`;
    popup.id = popupId;
    trigger.setAttribute("aria-controls", popupId);
    const label = [...document.querySelectorAll("label[for]")].find(item => item.htmlFor === select.id);
    let labelId = select.getAttribute("aria-labelledby");
    if (!labelId && label) {
      label.id ||= `custom-select-label-${nextId}`;
      labelId = label.id;
    }
    if (labelId) trigger.setAttribute("aria-labelledby", labelId);
    else if (select.getAttribute("aria-label")) trigger.setAttribute("aria-label", select.getAttribute("aria-label"));
    select.setAttribute("aria-hidden", "true");
    select.tabIndex = -1;

    const wasRequired = select.required;
    if (wasRequired) {
      select.dataset.customRequired = "true";
      select.required = false;
      trigger.setAttribute("aria-required", "true");
    }

    const error = document.createElement("span");
    error.className = "custom-select-error";
    error.setAttribute("role", "alert");
    error.hidden = true;
    error.textContent = select.dataset.requiredMessage || "একটি অপশন বেছে নিন।";

    const parent = select.parentNode;
    if (!parent) return;
    select.classList.add("custom-select-native");
    parent.insertBefore(wrapper, select);
    wrapper.append(select, trigger, popup);
    if (wasRequired) wrapper.append(error);

    const options = () => [...popup.querySelectorAll('[role="option"]')];
    const sync = () => {
      const selected = select.selectedOptions[0];
      value.textContent = selected?.textContent || "";
      trigger.disabled = select.disabled;
      options().forEach(option => {
        const active = option.dataset.value === select.value;
        option.setAttribute("aria-selected", String(active));
        option.classList.toggle("is-selected", active);
      });
      if (select.value) {
        error.hidden = true;
        trigger.removeAttribute("aria-invalid");
      }
    };
    const buildOptions = () => {
      popup.replaceChildren();
      [...select.options].forEach((item, index) => {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "custom-select-option";
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", String(item.selected));
        option.disabled = item.disabled;
        option.tabIndex = -1;
        option.dataset.value = item.value;
        option.id = `${popupId}-option-${index}`;
        option.textContent = item.textContent;
        option.addEventListener("click", () => {
          if (item.disabled) return;
          select.value = item.value;
          select.dispatchEvent(new Event("input", { bubbles: true }));
          select.dispatchEvent(new Event("change", { bubbles: true }));
          sync();
          close(wrapper, true);
        });
        popup.append(option);
      });
      sync();
    };
    const open = () => {
      if (trigger.disabled) return;
      closeOthers(wrapper);
      popup.hidden = false;
      wrapper.classList.add("is-open");
      trigger.setAttribute("aria-expanded", "true");
      const rect = wrapper.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      wrapper.classList.toggle("opens-up", spaceBelow < Math.min(popup.scrollHeight || 240, 280) && rect.top > spaceBelow);
      const selected = options().find(option => option.dataset.value === select.value && !option.disabled);
      (selected || options().find(option => !option.disabled))?.focus();
    };

    buildOptions();
    trigger.addEventListener("click", () => {
      if (popup.hidden) open();
      else close(wrapper);
    });
    trigger.addEventListener("keydown", event => {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
        event.preventDefault();
        open();
      }
    });
    popup.addEventListener("keydown", event => {
      const available = options().filter(option => !option.disabled);
      const currentIndex = available.indexOf(document.activeElement);
      if (event.key === "Escape") {
        event.preventDefault();
        close(wrapper, true);
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const direction = event.key === "ArrowDown" ? 1 : -1;
        available[Math.max(0, Math.min(available.length - 1, currentIndex + direction))]?.focus();
      } else if (event.key === "Home") {
        event.preventDefault();
        available[0]?.focus();
      } else if (event.key === "End") {
        event.preventDefault();
        available.at(-1)?.focus();
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        document.activeElement?.click();
      } else if (event.key === "Tab") {
        close(wrapper);
      }
    });
    select.addEventListener("change", sync);
    select.addEventListener("input", sync);
    select.form?.addEventListener("reset", () => window.setTimeout(sync, 0));
    if (wasRequired && select.form) {
      select.form.addEventListener("submit", event => {
        const invalid = [...select.form.querySelectorAll('select[data-custom-required="true"]')].find(item => !item.value);
        if (!invalid) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const invalidControl = enhanced.get(invalid);
        if (invalidControl) {
          invalidControl.error.hidden = false;
          invalidControl.trigger.setAttribute("aria-invalid", "true");
          invalidControl.trigger.focus();
        }
      });
    }
    enhanced.set(select, { trigger, error });
  }

  document.addEventListener("pointerdown", event => {
    document.querySelectorAll(".custom-select.is-open").forEach(wrapper => {
      if (!wrapper.contains(event.target)) close(wrapper);
    });
  });

  window.enhanceCustomSelect = enhance;
  window.enhanceCustomSelects = root => {
    (root || document).querySelectorAll("select:not([data-native-select])").forEach(enhance);
  };
})();
