(() => {
  "use strict";

  const controllerKey = "__pathshalaCursorController";
  if (window[controllerKey]) return;

  const cursor = document.getElementById("site-cursor");
  if (!cursor || typeof window.requestAnimationFrame !== "function") return;

  const root = document.documentElement;
  const interactiveSelector = "a[href],button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),summary,[role='button'],[data-cursor]";
  let eventController = null;
  let frame = null;
  let x = 0;
  let y = 0;
  let inputType = "mouse";
  let activeTouchId = null;
  let hideTouchAfterRender = false;
  let mousePressed = false;
  let hoveringInteractive = false;
  let nativeCursorHidden = false;
  let ignoreMouseUntil = 0;

  function updateState() {
    const state = inputType === "touch"
      ? "touch"
      : mousePressed
        ? "pressed"
        : hoveringInteractive
          ? "interactive"
          : "default";
    if (cursor.dataset.state !== state) cursor.dataset.state = state;
    if (cursor.dataset.input !== inputType) cursor.dataset.input = inputType;
  }

  function render() {
    frame = null;
    cursor.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    cursor.classList.add("is-visible");

    if (inputType === "mouse" && !nativeCursorHidden && cursor.isConnected) {
      const style = window.getComputedStyle(cursor);
      if (style.position === "fixed" && style.pointerEvents === "none"
        && style.visibility === "visible" && Number(style.opacity) > 0) {
        root.classList.add("has-custom-cursor");
        nativeCursorHidden = true;
      }
    }

    if (hideTouchAfterRender) {
      hideTouchAfterRender = false;
      frame = window.requestAnimationFrame(() => {
        frame = null;
        if (activeTouchId === null && inputType === "touch") hide();
        else scheduleRender();
      });
    }
  }

  function scheduleRender() {
    if (frame === null) frame = window.requestAnimationFrame(render);
  }

  function moveTo(clientX, clientY, type) {
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return;
    x = clientX;
    y = clientY;
    inputType = type;
    updateState();
    scheduleRender();
  }

  function hide() {
    if (frame !== null) {
      window.cancelAnimationFrame(frame);
      frame = null;
    }
    cursor.classList.remove("is-visible");
    root.classList.remove("has-custom-cursor");
    nativeCursorHidden = false;
    inputType = "mouse";
    activeTouchId = null;
    hideTouchAfterRender = false;
    mousePressed = false;
    hoveringInteractive = false;
    updateState();
  }

  function isFinePointer(event) {
    return event.pointerType === "mouse" || event.pointerType === "pen";
  }

  function closestInteractive(target) {
    const element = target?.nodeType === 1 ? target : target?.parentElement;
    return element?.closest(interactiveSelector) || null;
  }

  function handlePointerMove(event) {
    if (!isFinePointer(event)) return;
    moveTo(event.clientX, event.clientY, "mouse");
  }

  function handlePointerOver(event) {
    if ("pointerType" in event && !isFinePointer(event)) return;
    const entering = closestInteractive(event.target);
    if (!entering || hoveringInteractive) return;
    hoveringInteractive = true;
    updateState();
  }

  function handlePointerOut(event) {
    if ("pointerType" in event && !isFinePointer(event)) return;
    const leaving = closestInteractive(event.target);
    const entering = closestInteractive(event.relatedTarget);
    if (leaving && leaving !== entering && hoveringInteractive) {
      hoveringInteractive = Boolean(entering);
      updateState();
    }
  }

  function handlePointerDown(event) {
    if (!isFinePointer(event) || !event.isPrimary) return;
    moveTo(event.clientX, event.clientY, "mouse");
    mousePressed = true;
    updateState();
  }

  function handlePointerUp(event) {
    if (!isFinePointer(event)) return;
    mousePressed = false;
    updateState();
  }

  function handleTouchStart(event) {
    if (activeTouchId !== null || event.changedTouches.length === 0) return;
    const touch = event.changedTouches[0];
    activeTouchId = touch.identifier;
    hideTouchAfterRender = false;
    ignoreMouseUntil = performance.now() + 800;
    root.classList.remove("has-custom-cursor");
    nativeCursorHidden = false;
    mousePressed = false;
    hoveringInteractive = false;
    moveTo(touch.clientX, touch.clientY, "touch");
  }

  function handleTouchMove(event) {
    if (activeTouchId === null) return;
    for (let index = 0; index < event.touches.length; index++) {
      const touch = event.touches[index];
      if (touch.identifier === activeTouchId) {
        moveTo(touch.clientX, touch.clientY, "touch");
        return;
      }
    }
  }

  function handleTouchEnd(event) {
    if (activeTouchId === null) return;
    for (let index = 0; index < event.changedTouches.length; index++) {
      const touch = event.changedTouches[index];
      if (touch.identifier === activeTouchId) {
        ignoreMouseUntil = performance.now() + 800;
        activeTouchId = null;
        if (frame !== null && !cursor.classList.contains("is-visible")) {
          hideTouchAfterRender = true;
        } else {
          hide();
        }
        return;
      }
    }
  }

  function handleMouseMove(event) {
    if (performance.now() < ignoreMouseUntil) return;
    moveTo(event.clientX, event.clientY, "mouse");
  }

  function start() {
    if (eventController || !cursor.isConnected) return;
    eventController = new AbortController();
    const { signal } = eventController;
    const passive = { passive: true, signal };

    if ("PointerEvent" in window) {
      document.addEventListener("pointermove", handlePointerMove, passive);
      document.addEventListener("pointerover", handlePointerOver, passive);
      document.addEventListener("pointerout", handlePointerOut, passive);
      document.addEventListener("pointerdown", handlePointerDown, passive);
      window.addEventListener("pointerup", handlePointerUp, passive);
      window.addEventListener("pointercancel", handlePointerUp, passive);
      document.documentElement.addEventListener("pointerleave", event => {
        if (isFinePointer(event)) hide();
      }, passive);
    } else {
      document.addEventListener("mousemove", handleMouseMove, passive);
      document.addEventListener("mouseover", handlePointerOver, passive);
      document.addEventListener("mouseout", handlePointerOut, passive);
      document.addEventListener("mousedown", event => {
        if (performance.now() < ignoreMouseUntil) return;
        handleMouseMove(event);
        mousePressed = true;
        updateState();
      }, passive);
      window.addEventListener("mouseup", () => {
        mousePressed = false;
        updateState();
      }, passive);
      document.documentElement.addEventListener("mouseleave", hide, passive);
    }

    document.addEventListener("touchstart", handleTouchStart, passive);
    document.addEventListener("touchmove", handleTouchMove, passive);
    document.addEventListener("touchend", handleTouchEnd, passive);
    document.addEventListener("touchcancel", handleTouchEnd, passive);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) hide();
    }, { signal });
    window.addEventListener("blur", hide, { signal });
    window.addEventListener("resize", () => {
      if (!cursor.classList.contains("is-visible")) return;
      if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) hide();
      else scheduleRender();
    }, passive);
  }

  function stop() {
    eventController?.abort();
    eventController = null;
    hide();
  }

  window[controllerKey] = { start, stop };
  window.addEventListener("pagehide", stop);
  window.addEventListener("pageshow", start);
  start();
})();
