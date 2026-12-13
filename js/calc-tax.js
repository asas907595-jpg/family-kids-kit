/* ==========================================================================
   계산기 4 — 자녀세액공제·출산세액공제 연말정산
   2026년 귀속(2026.1.1. 시행 소득세법) 기준입니다.
   - 자녀세액공제: 1명 25만원, 2명 55만원, 3명 이상 55만원 + 2명 초과 1명당 40만원
     · 2026년 귀속은 '9세 이상' 자녀가 대상 (2017년생은 부칙에 따라 제외)
   - 출산·입양 세액공제: 첫째 30만원, 둘째 50만원, 셋째 이상 70만원 (출생·입양한 해 1회)
   ========================================================================== */
(function () {
  "use strict";

  var FK = (typeof window !== "undefined" ? window : this).FK;
  if (!FK) return;

  function childCredit(count) {
    var n = FK.clamp(count, 0, 12);
    if (n <= 0) return 0;
    if (n === 1) return 250000;
    if (n === 2) return 550000;
    return 550000 + (n - 2) * 400000;
  }

  function birthCredit(rank) {
    if (rank === "first") return 300000;
    if (rank === "second") return 500000;
    if (rank === "third") return 700000;
    return 0;
  }

  function computeTax(options) {
    var o = options || {};
    var older = FK.clamp(o.older, 0, 12);
    var younger = FK.clamp(o.younger, 0, 12);
    var rank = o.rank || "none";
    var liability = Math.max(0, FK.toNumber(o.taxLiability));

    var base = childCredit(older);
    var birth = birthCredit(rank);
    var total = base + birth;
    var refund = liability > 0 ? Math.min(total, liability) : total;

    return {
      valid: true,
      older: older,
      younger: younger,
      totalChildren: older + younger,
      rank: rank,
      baseCredit: base,
      birthCredit: birth,
      totalCredit: total,
      liability: liability,
      refund: refund,
      monthly: refund / 12,
      remainingTax: liability > 0 ? Math.max(0, liability - total) : 0,
      capped: liability > 0 && total > liability
    };
  }

  FK.childTaxCredit = childCredit;
  FK.birthTaxCredit = birthCredit;
  FK.computeTax = computeTax;

  /* ---------- 화면 연결 ---------- */

  function byId(id) { return document.getElementById(id); }

  function render() {
    var form = byId("taxForm");
    if (!form) return;

    var result = computeTax({
      older: byId("olderChildren").value,
      younger: byId("youngerChildren").value,
      rank: byId("birthRank").value,
      taxLiability: byId("taxLiability").value
    });

    byId("taxCount").textContent = result.totalChildren + "명";
    byId("taxBase").textContent = FK.won(result.baseCredit);
    byId("taxBirth").textContent = FK.won(result.birthCredit);
    byId("taxTotal").textContent = FK.won(result.totalCredit);
    byId("taxRefund").textContent = FK.won(result.refund);
    byId("taxMonthly").textContent = FK.won(result.monthly);

    var note = byId("taxNote");
    if (note) {
      if (result.totalChildren === 0 && result.birthCredit === 0) {
        note.textContent = "자녀 수와 출산·입양 여부를 입력하면 예상 공제액이 표시됩니다.";
      } else if (result.capped) {
        note.textContent = "산출세액보다 공제액이 커서 실제 환급액은 산출세액 한도(" +
          FK.won(result.liability) + ")로 제한됩니다.";
      } else if (result.liability > 0) {
        note.textContent = "산출세액 " + FK.won(result.liability) + " 기준으로 계산했습니다. 공제 후 남은 세액은 " +
          FK.won(result.remainingTax) + "입니다.";
      } else {
        note.textContent = "산출세액을 입력하지 않아 공제액 전액을 예상 절감액으로 표시했습니다. 실제 환급액은 산출세액에 따라 달라집니다.";
      }
    }
  }

  FK.renderTax = render;

  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("DOMContentLoaded", function () {
      var form = byId("taxForm");
      if (!form) return;
      form.addEventListener("input", render);
      form.addEventListener("change", render);
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        render();
      });
      render();
    });
  }
})();
