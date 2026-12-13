/* ==========================================================================
   계산기 2 — 다자녀 혜택 자가진단 & 연간 감면액
   제도마다 '다자녀' 기준이 다르므로 항목별로 자녀 수 기준을 따로 적용합니다.
   - 자동차 취득세: 2자녀 50%, 3자녀 이상 면제(6인 이하 승용은 140만원 한도)
   - 전기요금: 3자녀 이상 30%, 월 16,000원 한도
   - 도시가스: 3자녀 이상(취사 420원/월, 난방 겸용은 동절기 18,000원·그 외 2,470원)
   - 수도: 2자녀 이상 지자체 조례(기본 30% 가정)
   - 공공체육시설: 2자녀 30%, 3자녀 이상 50% 가정(조례별 차이)
   - 국립자연휴양림: 비수기 주중 30%, 성수기·주말 10%
   - KTX·SRT: 2자녀 30%, 3자녀 이상 50%
   - K-패스: 2자녀 30%, 3자녀 이상 50%
   - 고속도로(주말·공휴일): 2자녀 10%, 3자녀 이상 20%
   ========================================================================== */
(function () {
  "use strict";

  var FK = (typeof window !== "undefined" ? window : this).FK;
  if (!FK) return;

  function computeMulti(input) {
    var o = input || {};
    var children = FK.clamp(o.children, 1, 8);
    var is2 = children >= 2;
    var is3 = children >= 3;
    var rows = [];

    function add(key, label, eligible, saving, rateText, note) {
      rows.push({
        key: key,
        label: label,
        eligible: !!eligible,
        saving: eligible ? Math.max(0, Math.round(saving)) : 0,
        rateText: eligible ? rateText : "대상 아님",
        note: note || ""
      });
    }

    /* 1. 자동차 취득세 */
    var carTax = FK.clamp(o.carTax, 0, 100000000);
    var carSaving = 0;
    var carRate = "대상 아님";
    if (carTax > 0 && is2) {
      if (children >= 3) {
        if (o.carSeats === "over7") {
          carSaving = carTax > 2000000 ? carTax * 0.85 : carTax;
          carRate = carTax > 2000000 ? "85% 감면(200만원 초과분 15% 납부)" : "100% 면제";
        } else {
          carSaving = Math.min(carTax, 1400000);
          carRate = "면제(6인 이하 140만원 한도)";
        }
      } else {
        if (o.carSeats === "over7") {
          carSaving = carTax * 0.5;
          carRate = "50% 경감";
        } else {
          carSaving = Math.min(carTax * 0.5, 700000);
          carRate = "50% 경감(6인 이하 70만원 한도)";
        }
      }
    }
    add("car", "자동차 취득세", carTax > 0 && is2, carSaving, carRate,
      "18세 미만 자녀 2명 이상, 가구당 1대, 2027년 12월 31일 취득분까지");

    /* 2. 전기요금 */
    var elec = FK.clamp(o.electricity, 0, 10000000);
    var elecSaving = is3 ? Math.min(elec * 0.3, 16000) * 12 : 0;
    add("electric", "주택용 전기요금", is3 && elec > 0, elecSaving,
      "월 30%, 최대 16,000원",
      is3 ? "한전 123 또는 한전ON에서 신청" : "3자녀 이상 기준입니다. 3년 미만 영아·5인 이상 가구는 별도 할인 대상");

    /* 3. 도시가스 */
    var gasSaving = 0;
    var gasRate = "대상 아님";
    if (is3) {
      if (o.gasType === "heating") {
        gasSaving = 18000 * 4 + 2470 * 8; // 12~3월 18,000원, 그 외 2,470원
        gasRate = "동절기 18,000원·그 외 2,470원";
      } else if (o.gasType === "cook") {
        gasSaving = 420 * 12;
        gasRate = "월 420원";
      }
    }
    add("gas", "도시가스 요금", is3 && o.gasType !== "none", gasSaving, gasRate,
      "3자녀 이상, 공급사·지자체별 차이");

    /* 4. 수도·하수도 */
    var water = FK.clamp(o.water, 0, 10000000);
    var waterRate = FK.clamp(o.waterRate, 0, 100) / 100;
    var waterSaving = is2 ? water * waterRate * 12 : 0;
    add("water", "수도·하수도 요금", is2 && water > 0, waterSaving,
      Math.round(waterRate * 100) + "% 감면",
      "지자체 조례에 따라 대상 자녀 수·감면율이 다릅니다");

    /* 5. 공공체육시설 */
    var gym = FK.clamp(o.gym, 0, 10000000);
    var gymRate = FK.clamp(o.gymRate, 0, 100) / 100;
    var gymSaving = is2 ? gym * gymRate * 12 : 0;
    add("gym", "공공체육시설 이용료", is2 && gym > 0, gymSaving,
      Math.round(gymRate * 100) + "% 감면",
      "시·군·구 조례별로 30~50% (2자녀 30%, 3자녀 50%가 일반적)");

    /* 6. 국립자연휴양림 */
    var forest = FK.clamp(o.forestPrice !== undefined ? o.forestPrice : o.forest, 0, 10000000);
    var nights = FK.clamp(o.nights, 0, 30);
    var forestRate = o.season === "weekday" ? 0.3 : 0.1;
    var forestSaving = is2 ? forest * nights * forestRate : 0;
    add("forest", "국립자연휴양림 숙박", is2 && forest > 0 && nights > 0, forestSaving,
      Math.round(forestRate * 100) + "% 감면",
      "비수기 주중 30%, 성수기·주말 10% · 1가정 1실");

    /* 7. KTX·SRT */
    var ktx = FK.clamp(o.ktx, 0, 100000000);
    var ktxRate = is3 ? 0.5 : 0.3;
    var ktxSaving = is2 ? ktx * ktxRate : 0;
    add("ktx", "KTX·SRT 운임", is2 && ktx > 0, ktxSaving,
      Math.round(ktxRate * 100) + "% 할인",
      "25세 미만 자녀 2명 이상, 코레일·SR 회원 등록 필요");

    /* 8. K-패스 */
    var kpass = FK.clamp(o.kpass, 0, 10000000);
    var kpassRate = is3 ? 0.5 : 0.3;
    var kpassSaving = is2 ? kpass * 12 * kpassRate : 0;
    add("kpass", "K-패스 대중교통 환급", is2 && kpass > 0, kpassSaving,
      Math.round(kpassRate * 100) + "% 환급",
      "다자녀 가구는 기본 환급률에 가산 (2자녀 30%, 3자녀 이상 50%)");

    /* 9. 고속도로 통행료 */
    var highway = FK.clamp(o.highway, 0, 10000000);
    var highwayRate = is3 ? 0.2 : 0.1;
    var highwaySaving = is2 ? highway * 12 * highwayRate : 0;
    add("highway", "고속도로 통행료(주말·공휴일)", is2 && highway > 0, highwaySaving,
      Math.round(highwayRate * 100) + "% 할인",
      "재정고속도로만, 하이패스 등록·부모 탑승 확인 필요 (2029년 8월까지 한시)");

    var total = 0;
    var eligibleCount = 0;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].eligible) {
        total += rows[i].saving;
        if (rows[i].saving > 0) eligibleCount += 1;
      }
    }

    return {
      valid: true,
      children: children,
      is2: is2,
      is3: is3,
      rows: rows,
      total: total,
      eligibleCount: eligibleCount,
      monthlyAverage: total / 12
    };
  }

  FK.computeMulti = computeMulti;

  /* ---------- 화면 연결 ---------- */

  function byId(id) { return document.getElementById(id); }

  function render() {
    var form = byId("multiForm");
    if (!form) return;

    var result = computeMulti({
      children: byId("childCount").value,
      carTax: byId("carTax").value,
      carSeats: byId("carSeats").value,
      electricity: byId("electricity").value,
      gasType: byId("gasType").value,
      water: byId("water").value,
      waterRate: byId("waterRate").value,
      gym: byId("gym").value,
      gymRate: byId("gymRate").value,
      forest: byId("forestPrice").value,
      nights: byId("forestNights").value,
      season: byId("forestSeason").value,
      ktx: byId("ktx").value,
      kpass: byId("kpass").value,
      highway: byId("highway").value
    });

    byId("multiTotal").textContent = FK.won(result.total);
    byId("multiMonthly").textContent = FK.won(result.monthlyAverage);
    byId("multiCount").textContent = result.eligibleCount + "개 항목";
    byId("multiChildren").textContent = result.children + "명";

    var status = byId("multiStatus");
    if (status) {
      if (result.children >= 3) {
        status.textContent = "3자녀 이상: 취득세·전기·가스·철도·K-패스까지 가장 넓은 혜택 대상입니다.";
      } else if (result.children === 2) {
        status.textContent = "2자녀: 취득세·수도·체육·휴양림·철도·K-패스·고속도로 혜택 대상입니다. 전기·가스는 3자녀 기준입니다.";
      } else {
        status.textContent = "1자녀: 다자녀 감면 대상은 아니지만, 아래 표에서 2자녀부터 달라지는 기준을 미리 확인할 수 있습니다.";
      }
    }

    var body = byId("multiBody");
    if (body) {
      var html = "";
      for (var i = 0; i < result.rows.length; i++) {
        var r = result.rows[i];
        html += "<tr><th scope=\"row\">" + r.label + "</th><td>" + (r.eligible ? "대상" : "—") +
          "</td><td>" + r.rateText + "</td><td class=\"num\">" +
          (r.eligible ? FK.won(r.saving) : "0원") + "</td></tr>";
      }
      body.innerHTML = html;
    }

    var notes = byId("multiNotes");
    if (notes) {
      var list = "";
      for (var j = 0; j < result.rows.length; j++) {
        if (result.rows[j].note) {
          list += "<li><strong>" + result.rows[j].label + "</strong> — " + result.rows[j].note + "</li>";
        }
      }
      notes.innerHTML = list;
    }
  }

  FK.renderMulti = render;

  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("DOMContentLoaded", function () {
      var form = byId("multiForm");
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
