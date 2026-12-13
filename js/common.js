/* ==========================================================================
   다둥이육아랩 (FamilyKids Kit) — 공통 스크립트
   숫자·날짜 유틸, 모바일 메뉴, 체크리스트 저장(localStorage), 현재 연도
   외부 라이브러리 없이 동작합니다.
   ========================================================================== */
(function () {
  "use strict";

  var FK = (typeof window !== "undefined" ? window : this).FK || {};
  (typeof window !== "undefined" ? window : this).FK = FK;

  /* ---------- 숫자 ---------- */

  /** '1,234만', '12 000', '3.5' 같은 입력에서 숫자만 안전하게 뽑아냅니다. */
  FK.toNumber = function (value) {
    if (typeof value === "number") return isFinite(value) ? value : 0;
    if (value === null || value === undefined) return 0;
    var cleaned = String(value).replace(/[^0-9.\-]/g, "");
    var n = parseFloat(cleaned);
    return isFinite(n) ? n : 0;
  };

  /** 범위를 벗어난 값은 경계값으로 자릅니다. */
  FK.clamp = function (value, min, max) {
    var n = FK.toNumber(value);
    if (typeof min === "number" && n < min) n = min;
    if (typeof max === "number" && n > max) n = max;
    return n;
  };

  /** 1234567 -> '1,234,567' */
  FK.comma = function (n) {
    if (!isFinite(n)) return "0";
    var rounded = Math.round(n);
    return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  };

  /** 1234567 -> '1,234,567원' */
  FK.won = function (n) {
    return FK.comma(n) + "원";
  };

  /** 1234567 -> '123.5만원' (큰 금액을 읽기 쉽게) */
  FK.manwon = function (n) {
    var man = n / 10000;
    if (Math.abs(man) >= 100) return FK.comma(Math.round(man)) + "만원";
    return (Math.round(man * 10) / 10).toString().replace(/\.0$/, "") + "만원";
  };

  /* ---------- 날짜 ---------- */

  /** 'YYYY-MM-DD' -> { y, m, d } (m은 1~12). 형식이 틀리면 null. */
  FK.parseDate = function (value) {
    if (!value) return null;
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(value).trim());
    if (!m) return null;
    var y = parseInt(m[1], 10);
    var mo = parseInt(m[2], 10);
    var d = parseInt(m[3], 10);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return { y: y, m: mo, d: d };
  };

  /** 두 날짜 사이의 만 개월 수 (생일이 지나지 않았으면 1개월 차감). */
  FK.ageInMonths = function (birth, ref) {
    if (!birth || !ref) return 0;
    var months = (ref.y - birth.y) * 12 + (ref.m - birth.m);
    if (ref.d < birth.d) months -= 1;
    return months < 0 ? 0 : months;
  };

  /** 날짜에 개월 수를 더한 뒤 'YYYY-MM-DD'로 돌려줍니다. */
  FK.addMonths = function (date, months) {
    if (!date) return "";
    var total = date.y * 12 + (date.m - 1) + months;
    var y = Math.floor(total / 12);
    var m = (total % 12) + 1;
    var d = date.d;
    var last = new Date(y, m, 0).getDate();
    if (d > last) d = last;
    return y + "-" + (m < 10 ? "0" + m : m) + "-" + (d < 10 ? "0" + d : d);
  };

  /** 날짜에 일수를 더한 뒤 'YYYY-MM-DD'로 돌려줍니다. */
  FK.addDays = function (value, days) {
    var p = FK.parseDate(value);
    if (!p) return "";
    var d = new Date(p.y, p.m - 1, p.d + days);
    var y = d.getFullYear();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return y + "-" + (m < 10 ? "0" + m : m) + "-" + (day < 10 ? "0" + day : day);
  };

  /** 오늘 날짜를 'YYYY-MM-DD'로. */
  FK.todayString = function () {
    var now = new Date();
    var m = now.getMonth() + 1;
    var d = now.getDate();
    return now.getFullYear() + "-" + (m < 10 ? "0" + m : m) + "-" + (d < 10 ? "0" + d : d);
  };

  /** 'YYYY-MM-DD' -> 'YYYY년 M월 D일' */
  FK.koreanDate = function (value) {
    var p = FK.parseDate(value);
    if (!p) return value || "";
    return p.y + "년 " + p.m + "월 " + p.d + "일";
  };

  /* ---------- 화면 초기화 ---------- */

  function initNav() {
    var toggle = document.querySelector(".nav-toggle");
    var nav = document.querySelector(".site-nav");
    if (!toggle || !nav) return;

    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });

    nav.addEventListener("click", function (event) {
      if (event.target && event.target.tagName === "A") {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  function initYear() {
    var nodes = document.querySelectorAll("[data-year]");
    var year = String(new Date().getFullYear());
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = year;
  }

  function storageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (err) {
      /* 시크릿 모드 등 저장이 막힌 경우 조용히 넘어갑니다. */
    }
  }

  function initChecklists() {
    var boxes = document.querySelectorAll("[data-checklist]");
    for (var i = 0; i < boxes.length; i++) {
      (function (box) {
        var key = "fk:" + (box.getAttribute("data-checklist") || "default");
        var saved = {};
        try {
          saved = JSON.parse(storageGet(key) || "{}") || {};
        } catch (err) {
          saved = {};
        }

        var inputs = box.querySelectorAll('input[type="checkbox"][data-check-id]');
        var bar = box.querySelector("[data-progress-bar]");
        var label = box.querySelector("[data-progress-label]");

        function update() {
          var done = 0;
          for (var j = 0; j < inputs.length; j++) if (inputs[j].checked) done += 1;
          var pct = inputs.length ? Math.round((done / inputs.length) * 100) : 0;
          if (bar) bar.style.width = pct + "%";
          if (label) label.textContent = done + " / " + inputs.length + " 완료 (" + pct + "%)";
        }

        for (var j = 0; j < inputs.length; j++) {
          (function (input) {
            var id = input.getAttribute("data-check-id");
            if (saved[id]) input.checked = true;
            input.addEventListener("change", function () {
              saved[id] = input.checked;
              storageSet(key, JSON.stringify(saved));
              update();
            });
          })(inputs[j]);
        }

        var reset = box.querySelector("[data-checklist-reset]");
        if (reset) {
          reset.addEventListener("click", function () {
            saved = {};
            storageSet(key, "{}");
            for (var k = 0; k < inputs.length; k++) inputs[k].checked = false;
            update();
          });
        }

        update();
      })(boxes[i]);
    }
  }

  function initCopyButtons() {
    var buttons = document.querySelectorAll("[data-copy]");
    for (var i = 0; i < buttons.length; i++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          var text = btn.getAttribute("data-copy") || "";
          var done = function () {
            var original = btn.textContent;
            btn.textContent = "복사됨";
            setTimeout(function () {
              btn.textContent = original;
            }, 1600);
          };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done, done);
          } else {
            done();
          }
        });
      })(buttons[i]);
    }
  }

  FK.init = function () {
    initNav();
    initYear();
    initChecklists();
    initCopyButtons();
  };

  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("DOMContentLoaded", function () {
      FK.init();
    });
  }
})();
