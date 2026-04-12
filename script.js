/**
 * Fix & Chill: Мастерская — 20 уровней
 * Мышь: pointerdown + движение на window (capture).
 * Телефон: touchstart + touchmove/touchend на window — так надёжнее, чем только pointer*.
 */

document.addEventListener("DOMContentLoaded", function () {
  var gameField = document.getElementById("gameField");
  var coinsCount = document.getElementById("coinsCount");
  var message = document.getElementById("message");
  var subtitle = document.getElementById("subtitle");
  var levelNumSpan = document.getElementById("levelNum");
  var levelWhatSpan = document.getElementById("levelWhat");
  var nextBtn = document.getElementById("nextBtn");
  var allDone = document.getElementById("allDone");

  var MAX_LEVEL = 20;

  // Подсказка для каждого уровня (порядок как в HTML)
  var LEVEL_HINTS = [
    "Перетащи ножку стула на пунктирное место справа снизу.",
    "У стола не хватает ножки — поставь её на пунктир.",
    "Прикрепи стрелку к центру циферблата.",
    "Вкрути лампочку в патрон лампы.",
    "Доставь недостающий угол рамки на картину.",
    "Поставь колесо на машинку.",
    "Прикрепи ручку к кружке слева.",
    "Наклей корешок на книгу слева.",
    "Вставь стекло в середину окна.",
    "Прикрепи носик к чайнику справа.",
    "Вставь антенну в гнездо сверху радио.",
    "Повесь второй кронштейн под полку.",
    "Вставь зеркало в раму.",
    "Прикрепи ручку к зонту.",
    "Поставь второй колокольчик на будильник.",
    "Прикрепи вторую лямку к рюкзаку.",
    "Вставь «камеру» в вырез на телефоне.",
    "Соедини черенок с лопатой.",
    "Надень дужку на корпус замка.",
    "Поставь зубец на корону."
  ];

  // Коротко: предмет и что именно чиним (показывается на каждом уровне)
  var LEVEL_WHAT_FIX = [
    "Стул — поставить ножку",
    "Стол — поставить ножку",
    "Часы — прикрепить стрелку",
    "Лампа — вкрутить лампочку",
    "Картина — угол рамки",
    "Машинка — колесо",
    "Кружка — ручка",
    "Книга — корешок",
    "Окно — стекло",
    "Чайник — носик",
    "Радио — антенна",
    "Полка — кронштейн",
    "Зеркало — вставить зеркало",
    "Зонт — ручка",
    "Будильник — колокольчик",
    "Рюкзак — лямка",
    "Телефон — камера",
    "Лопата — черенок",
    "Замок — дужка",
    "Корона — зубец"
  ];

  var coins = 0;
  var currentLevel = 1;

  var isRepaired = false;
  var isDragging = false;
  var grabOffsetX = 0;
  var grabOffsetY = 0;

  // Какую деталь сейчас тянем
  var dragEl = null;
  var dropZoneEl = null;
  var activePointerId = null;
  // Для телефона: номер пальца из Touch Events
  var activeTouchId = null;
  // На телефоне тянем через touch*; плюс запасной вариант, если браузер не помечает палец как coarse
  var useTouchPath = (function () {
    if (typeof window.matchMedia !== "function") {
      return "ontouchstart" in window;
    }
    if (window.matchMedia("(pointer: coarse)").matches) {
      return true;
    }
    var touchCapable =
      "ontouchstart" in window ||
      (typeof navigator.maxTouchPoints === "number" && navigator.maxTouchPoints > 0);
    if (touchCapable && window.matchMedia("(max-width: 1024px)").matches) {
      return true;
    }
    return false;
  })();
  var pointerTrackingOn = false;
  var touchTrackingOn = false;

  function updateCoinsDisplay() {
    coinsCount.textContent = String(coins);
  }

  /**
   * Показать нужный уровень и обновить текст
   */
  function showLevel(num) {
    currentLevel = num;
    isRepaired = false;
    message.hidden = true;
    nextBtn.hidden = true;
    allDone.hidden = true;

    var i;
    for (i = 1; i <= MAX_LEVEL; i++) {
      var layer = document.getElementById("level-" + i);
      if (layer) {
        layer.classList.toggle("is-active", i === num);
      }
    }

    levelNumSpan.textContent = String(num);
    subtitle.textContent = LEVEL_HINTS[num - 1] || "";
    if (levelWhatSpan) {
      levelWhatSpan.textContent = LEVEL_WHAT_FIX[num - 1] || "—";
    }
  }

  /**
   * Центр перетаскиваемой детали попал в зону сброса?
   */
  function isDragOverZone() {
    if (!dragEl || !dropZoneEl) {
      return false;
    }
    var pieceRect = dragEl.getBoundingClientRect();
    var zoneRect = dropZoneEl.getBoundingClientRect();

    var cx = pieceRect.left + pieceRect.width / 2;
    var cy = pieceRect.top + pieceRect.height / 2;

    var insideX = cx >= zoneRect.left && cx <= zoneRect.right;
    var insideY = cy >= zoneRect.top && cy <= zoneRect.bottom;

    return insideX && insideY;
  }

  /**
   * Поставить деталь в красную зону: координаты от .level-layer.
   * Размер детали — из CSS (.is-fixed), как у «родных» частей.
   * Выравнивание: ножки/колёса — к нижнему краю зоны и по центру по ширине; остальное — по центру.
   */
  function snapPieceToZone(piece, zone) {
    if (!piece || !zone) {
      return;
    }
    var layer = zone.closest(".level-layer");
    if (!layer) {
      return;
    }

    var lr = layer.getBoundingClientRect();
    var zr = zone.getBoundingClientRect();
    var zlx = zr.left - lr.left;
    var zty = zr.top - lr.top;
    var zw = zr.width;
    var zh = zr.height;

    /* Носик чайника: зона с rotate — по центру, размер из CSS */
    if (zone.classList.contains("lv10-zone")) {
      piece.style.width = "";
      piece.style.height = "";
      piece.style.boxSizing = "";
      var cx10 = zr.left + zr.width / 2 - lr.left;
      var cy10 = zr.top + zr.height / 2 - lr.top;
      piece.style.left = Math.round(cx10 - piece.offsetWidth / 2) + "px";
      piece.style.top = Math.round(cy10 - piece.offsetHeight / 2) + "px";
      return;
    }

    piece.style.width = "";
    piece.style.height = "";
    piece.style.boxSizing = "";

    var pw = piece.offsetWidth;
    var ph = piece.offsetHeight;
    var relLeft;
    var relTop;

    /* Ножки стула/стола и колесо — стоят на «полу», как остальные */
    if (
      zone.classList.contains("lv1-zone") ||
      zone.classList.contains("lv2-zone") ||
      zone.classList.contains("lv6-zone") ||
      zone.classList.contains("lv14-zone") ||
      zone.classList.contains("lv18-zone") ||
      zone.classList.contains("lv20-zone")
    ) {
      relLeft = zlx + (zw - pw) / 2;
      relTop = zty + zh - ph;
    } else if (zone.classList.contains("lv5-zone")) {
      /* Угол рамки — к правому нижнему углу зоны */
      relLeft = zlx + zw - pw;
      relTop = zty + zh - ph;
    } else {
      relLeft = zlx + (zw - pw) / 2;
      relTop = zty + (zh - ph) / 2;
    }

    piece.style.left = Math.round(relLeft) + "px";
    piece.style.top = Math.round(relTop) + "px";
  }

  function onRepairSuccess() {
    if (isRepaired) {
      return;
    }
    isRepaired = true;

    coins = coins + 10;
    updateCoinsDisplay();

    var piece = dragEl;
    var zoneEl = dropZoneEl;

    piece.classList.add("is-fixed");
    zoneEl.classList.add("is-filled");

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        snapPieceToZone(piece, zoneEl);
      });
    });

    message.hidden = false;

    if (currentLevel < MAX_LEVEL) {
      nextBtn.hidden = false;
    } else {
      allDone.hidden = false;
    }
  }

  /**
   * Двигаем деталь за координатами (clientX/clientY — как у мыши, так у касания)
   */
  function moveDragTo(clientX, clientY) {
    if (!isDragging || isRepaired || !dragEl) {
      return;
    }

    var fieldRect = gameField.getBoundingClientRect();
    var newLeft = clientX - fieldRect.left - grabOffsetX;
    var newTop = clientY - fieldRect.top - grabOffsetY;

    var maxLeft = gameField.clientWidth - dragEl.offsetWidth;
    var maxTop = gameField.clientHeight - dragEl.offsetHeight;
    if (newLeft < 0) {
      newLeft = 0;
    }
    if (newTop < 0) {
      newTop = 0;
    }
    if (newLeft > maxLeft) {
      newLeft = maxLeft;
    }
    if (newTop > maxTop) {
      newTop = maxTop;
    }

    dragEl.style.left = newLeft + "px";
    dragEl.style.top = newTop + "px";
  }

  function removePointerWindowListeners() {
    if (!pointerTrackingOn) {
      return;
    }
    pointerTrackingOn = false;
    window.removeEventListener("pointermove", onWindowPointerMove, true);
    window.removeEventListener("pointerup", onWindowPointerUp, true);
    window.removeEventListener("pointercancel", onWindowPointerUp, true);
  }

  function removeTouchWindowListeners() {
    if (!touchTrackingOn) {
      return;
    }
    touchTrackingOn = false;
    window.removeEventListener("touchmove", onWindowTouchMove, true);
    window.removeEventListener("touchend", onWindowTouchEnd, true);
    window.removeEventListener("touchcancel", onWindowTouchEnd, true);
  }

  function onWindowPointerMove(e) {
    if (e.pointerId !== activePointerId) {
      return;
    }
    e.preventDefault();
    moveDragTo(e.clientX, e.clientY);
  }

  function onWindowPointerUp(e) {
    if (e.pointerId !== activePointerId) {
      return;
    }
    removePointerWindowListeners();
    finishDrag();
  }

  function onWindowTouchMove(e) {
    var i;
    var t;
    for (i = 0; i < e.changedTouches.length; i++) {
      t = e.changedTouches[i];
      if (t.identifier === activeTouchId) {
        e.preventDefault();
        moveDragTo(t.clientX, t.clientY);
        return;
      }
    }
    /* Иногда координаты только в touches */
    for (i = 0; i < e.touches.length; i++) {
      t = e.touches[i];
      if (t.identifier === activeTouchId) {
        e.preventDefault();
        moveDragTo(t.clientX, t.clientY);
        return;
      }
    }
  }

  function onWindowTouchEnd(e) {
    var i;
    for (i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === activeTouchId) {
        e.preventDefault();
        removeTouchWindowListeners();
        activeTouchId = null;
        finishDrag();
        return;
      }
    }
  }

  /**
   * Отпустили палец/мышь: проверка зоны и сброс
   */
  function finishDrag() {
    if (!isDragging) {
      return;
    }

    removePointerWindowListeners();
    removeTouchWindowListeners();

    var el = dragEl;
    var zone = dropZoneEl;
    var pid = activePointerId;

    isDragging = false;
    activePointerId = null;
    activeTouchId = null;

    if (el) {
      el.style.zIndex = "";
      if (pid != null) {
        try {
          el.releasePointerCapture(pid);
        } catch (ignore) {
          /* уже отпущено */
        }
      }
    }

    dragEl = null;
    dropZoneEl = null;

    if (isRepaired || !el || !zone) {
      return;
    }

    dragEl = el;
    dropZoneEl = zone;
    if (isDragOverZone()) {
      onRepairSuccess();
    }
    dragEl = null;
    dropZoneEl = null;
  }

  /**
   * Начать перетаскивание (общая часть для мыши и пальца)
   */
  function beginDrag(item, layer, clientX, clientY, pointerIdForCapture) {
    isDragging = true;
    dragEl = item;
    dropZoneEl = layer.querySelector(".drop-zone");

    var rect = dragEl.getBoundingClientRect();
    grabOffsetX = clientX - rect.left;
    grabOffsetY = clientY - rect.top;

    dragEl.style.zIndex = "20";

    if (pointerIdForCapture != null) {
      activePointerId = pointerIdForCapture;
      try {
        dragEl.setPointerCapture(pointerIdForCapture);
      } catch (ignore) {
        /* старые браузеры */
      }
      pointerTrackingOn = true;
      window.addEventListener("pointermove", onWindowPointerMove, {
        capture: true,
        passive: false
      });
      window.addEventListener("pointerup", onWindowPointerUp, { capture: true });
      window.addEventListener("pointercancel", onWindowPointerUp, { capture: true });
    }
  }

  function targetToElement(t) {
    if (!t) {
      return null;
    }
    return t.nodeType === 1 ? t : t.parentElement;
  }

  function tryStartDragFromEventTarget(targetEl, clientX, clientY, pointerIdForCapture) {
    var item = targetEl && targetEl.closest(".drag-item");
    if (!item) {
      return false;
    }
    var layer = item.closest(".level-layer");
    if (!layer || !layer.classList.contains("is-active")) {
      return false;
    }
    if (item.classList.contains("is-fixed")) {
      return false;
    }
    beginDrag(item, layer, clientX, clientY, pointerIdForCapture);
    return true;
  }

  // --- Телефон: только Touch Events (надёжнее, чем pointer* на части браузеров) ---
  gameField.addEventListener(
    "touchstart",
    function (e) {
      if (!useTouchPath) {
        return;
      }
      if (e.touches.length !== 1) {
        return;
      }
      var touch = e.touches[0];
      var el = targetToElement(e.target);
      if (!tryStartDragFromEventTarget(el, touch.clientX, touch.clientY, null)) {
        return;
      }
      e.preventDefault();
      activeTouchId = touch.identifier;
      touchTrackingOn = true;
      window.addEventListener("touchmove", onWindowTouchMove, {
        capture: true,
        passive: false
      });
      window.addEventListener("touchend", onWindowTouchEnd, { capture: true, passive: false });
      window.addEventListener("touchcancel", onWindowTouchEnd, { capture: true, passive: false });
    },
    { passive: false }
  );

  // --- Компьютер и планшеты со стилусом: Pointer Events + window (capture) ---
  gameField.addEventListener(
    "pointerdown",
    function (e) {
      /* На телефоне палец идёт через touchstart; мышь на ноутбуке — всё равно через pointer */
      if (useTouchPath && e.pointerType !== "mouse") {
        return;
      }
      if (e.pointerType === "mouse" && e.button !== 0) {
        return;
      }
      var item = e.target.closest(".drag-item");
      if (!item) {
        return;
      }
      var layer = item.closest(".level-layer");
      if (!layer || !layer.classList.contains("is-active")) {
        return;
      }
      if (item.classList.contains("is-fixed")) {
        return;
      }

      e.preventDefault();
      beginDrag(item, layer, e.clientX, e.clientY, e.pointerId);
    },
    { passive: false }
  );

  // Следующий уровень
  nextBtn.addEventListener("click", function () {
    if (currentLevel < MAX_LEVEL) {
      showLevel(currentLevel + 1);
    }
  });

  updateCoinsDisplay();
  showLevel(1);
});
