/**
 * Fix & Chill: Мастерская — 11 уровней
 * Перетаскивание: mousedown → mousemove → mouseup
 */

document.addEventListener("DOMContentLoaded", function () {
  var gameField = document.getElementById("gameField");
  var coinsCount = document.getElementById("coinsCount");
  var message = document.getElementById("message");
  var subtitle = document.getElementById("subtitle");
  var levelNumSpan = document.getElementById("levelNum");
  var nextBtn = document.getElementById("nextBtn");
  var allDone = document.getElementById("allDone");

  var MAX_LEVEL = 11;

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
    "Вставь антенну в гнездо сверху радио."
  ];

  var coins = 0;
  var currentLevel = 1;

  var isRepaired = false;
  var isDragging = false;
  var grabOffsetX = 0;
  var grabOffsetY = 0;

  // Какую деталь сейчас тянем (заполняется при mousedown)
  var dragEl = null;
  var dropZoneEl = null;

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
   * Прилипнуть деталь к центру зоны
   */
  function snapPieceToZone() {
    var fieldRect = gameField.getBoundingClientRect();
    var zoneRect = dropZoneEl.getBoundingClientRect();

    var left = zoneRect.left - fieldRect.left + zoneRect.width / 2 - dragEl.offsetWidth / 2;
    var top = zoneRect.top - fieldRect.top + zoneRect.height / 2 - dragEl.offsetHeight / 2;

    dragEl.style.left = left + "px";
    dragEl.style.top = top + "px";
  }

  function onRepairSuccess() {
    if (isRepaired) {
      return;
    }
    isRepaired = true;

    coins = coins + 10;
    updateCoinsDisplay();

    snapPieceToZone();
    dragEl.classList.add("is-fixed");

    message.hidden = false;

    if (currentLevel < MAX_LEVEL) {
      nextBtn.hidden = false;
    } else {
      allDone.hidden = false;
    }
  }

  // --- Захват детали (только активный уровень) ---
  gameField.addEventListener("mousedown", function (e) {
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
    isDragging = true;
    dragEl = item;
    dropZoneEl = layer.querySelector(".drop-zone");

    var legRect = dragEl.getBoundingClientRect();
    grabOffsetX = e.clientX - legRect.left;
    grabOffsetY = e.clientY - legRect.top;

    dragEl.style.zIndex = "20";
  });

  document.addEventListener("mousemove", function (e) {
    if (!isDragging || isRepaired || !dragEl) {
      return;
    }

    var fieldRect = gameField.getBoundingClientRect();
    var newLeft = e.clientX - fieldRect.left - grabOffsetX;
    var newTop = e.clientY - fieldRect.top - grabOffsetY;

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
  });

  document.addEventListener("mouseup", function () {
    if (!isDragging) {
      return;
    }
    isDragging = false;
    if (dragEl) {
      dragEl.style.zIndex = "";
    }

    if (isRepaired || !dragEl || !dropZoneEl) {
      dragEl = null;
      dropZoneEl = null;
      return;
    }

    if (isDragOverZone()) {
      onRepairSuccess();
    }

    dragEl = null;
    dropZoneEl = null;
  });

  // Следующий уровень
  nextBtn.addEventListener("click", function () {
    if (currentLevel < MAX_LEVEL) {
      showLevel(currentLevel + 1);
    }
  });

  updateCoinsDisplay();
  showLevel(1);
});
