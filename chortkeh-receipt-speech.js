/*
 * JavaScript facade and review-only UI for Android SpeechRecognizer.
 * Loaded only after the receipt-reader feature flag is explicitly enabled.
 * It only prefills the existing Chortkeh expense form; it never saves.
 */
(function (window, document) {
  "use strict";
  if (window.CHORTEKH_RECEIPT_READER_ENABLED !== true) return;
  if (!window.ChortkehSpeech || !window.ChortkehReceiptBridge) return;

  const callbacks = { onPartial: null, onResult: null, onParsed: null, onError: null, onStatus: null };
  window.ChortkehReceiptSpeech = Object.freeze({
    isAvailable: () => !!window.ChortkehSpeech.isAvailable(),
    start: (languageTag = "fa-IR", handlers = {}) => {
      Object.keys(callbacks).forEach(key => { callbacks[key] = typeof handlers[key] === "function" ? handlers[key] : null; });
      window.ChortkehSpeech.startListening(languageTag);
      return true;
    },
    stop: () => window.ChortkehSpeech.stopListening(),
    cancel: () => window.ChortkehSpeech.cancel(),
    onPartial: text => { if (callbacks.onPartial) callbacks.onPartial(text); },
    onResult: text => {
      if (callbacks.onResult) callbacks.onResult(text);
      if (callbacks.onParsed && typeof window.ChortkehSpeech.parseTranscript === "function") {
        try {
          const candidates = JSON.parse(window.ChortkehSpeech.parseTranscript(text));
          callbacks.onParsed(candidates, text);
        } catch (error) {
          callbacks.onParsed([], text);
        }
      }
    },
    onError: (code, message) => { if (callbacks.onError) callbacks.onError({ code, message }); },
    onStatus: status => { if (callbacks.onStatus) callbacks.onStatus(status); }
  });

  function mountReceiptPanel() {
    if (document.getElementById("chortkehReceiptPanel")) return;
    const expensePanel = document.getElementById("expenseFormPanel");
    if (!expensePanel || !expensePanel.parentNode) return;

    const panel = document.createElement("section");
    panel.id = "chortkehReceiptPanel";
    panel.dir = "rtl";
    panel.style.cssText = "position:sticky;top:0;z-index:8;background:#f5f8ff;border:1px solid #d9e3f5;border-radius:14px;padding:12px;margin:0 0 12px;box-shadow:0 2px 8px rgba(0,0,0,.06)";
    panel.innerHTML = `
      <div style="font-weight:700;margin-bottom:6px">فاکتورخوان گفتاری</div>
      <div id="chortkehReceiptStatus" role="status" style="font-size:13px;margin-bottom:8px">برای شروع، دکمه شروع گفتار را بزن.</div>
      <textarea id="chortkehReceiptTranscript" rows="3" readonly aria-label="متن تشخیص داده‌شده" style="width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:9px;padding:8px;background:#fff;font:inherit;resize:vertical"></textarea>
      <div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:8px">
        <button type="button" id="chortkehReceiptStart" class="btn">شروع / ادامه گفتار</button>
        <button type="button" id="chortkehReceiptFinish" class="btn" disabled>پایان گفتار</button>
        <button type="button" id="chortkehReceiptConvert" class="btn" disabled>تبدیل به اقلام</button>
        <button type="button" id="chortkehReceiptClear" class="btn">پاک‌کردن</button>
      </div>
      <div id="chortkehReceiptItems" style="margin-top:10px"></div>
      <div style="font-size:11px;color:#526174;margin-top:8px">هیچ موردی خودکار ذخیره نمی‌شود؛ برای ثبت، هر قلم را به فرم هزینه منتقل کن و دکمه ثبت معمول چرتکه را بزن.</div>
    `;
    expensePanel.parentNode.insertBefore(panel, expensePanel);

    const status = panel.querySelector("#chortkehReceiptStatus");
    const transcriptField = panel.querySelector("#chortkehReceiptTranscript");
    const startButton = panel.querySelector("#chortkehReceiptStart");
    const finishButton = panel.querySelector("#chortkehReceiptFinish");
    const convertButton = panel.querySelector("#chortkehReceiptConvert");
    const clearButton = panel.querySelector("#chortkehReceiptClear");
    const itemsRoot = panel.querySelector("#chortkehReceiptItems");
    let transcript = "";
    let partial = "";
    let active = false;
    let candidates = [];

    function showTranscript() {
      transcriptField.value = [transcript, partial].filter(Boolean).join(transcript && partial ? "\n" : "");
      transcriptField.scrollTop = transcriptField.scrollHeight;
      convertButton.disabled = !transcript.trim() || active;
    }

    function renderCandidates(rows) {
      candidates = Array.isArray(rows) ? rows : [];
      itemsRoot.replaceChildren();
      if (!candidates.length) {
        const empty = document.createElement("div");
        empty.style.cssText = "font-size:13px;color:#64748b;padding:8px 0";
        empty.textContent = "هنوز قلم قابل‌بررسی استخراج نشده است. متن گفتار و مبلغ‌های دارای واژه تومان را بررسی کن.";
        itemsRoot.appendChild(empty);
        return;
      }
      const total = candidates.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
      const heading = document.createElement("div");
      heading.style.cssText = "font-weight:700;margin-bottom:6px";
      heading.textContent = "اقلام پیشنهادی (" + candidates.length + ") — جمع پیشنهادی: " + new Intl.NumberFormat("fa-IR").format(total) + " تومان";
      itemsRoot.appendChild(heading);
      candidates.forEach((item, index) => {
        const row = document.createElement("div");
        row.style.cssText = "background:#fff;border:1px solid #dbe3ef;border-radius:10px;padding:9px;margin-top:7px";
        const detail = document.createElement("div");
        detail.style.cssText = "font-size:13px;line-height:1.8;margin-bottom:6px";
        detail.textContent = (index + 1) + ". " + (item.title || "بدون عنوان") + " | مقدار: " + (item.quantity || "1") + (item.unit ? " " + item.unit : "") + " | مبلغ: " + new Intl.NumberFormat("fa-IR").format(Number(item.amount) || 0) + " تومان";
        row.appendChild(detail);
        const transfer = document.createElement("button");
        transfer.type = "button";
        transfer.className = "btn";
        transfer.textContent = "انتقال این قلم به فرم هزینه";
        transfer.addEventListener("click", () => {
          const result = window.ChortkehReceiptBridge.openExpense({
            title: item.title || "",
            quantity: item.quantity || "1",
            unit: item.unit || "",
            amount: item.amount || "",
            description: "پیشنهاد فاکتورخوان؛ پیش از ثبت بررسی شود."
          });
          if (result && result.ok) {
            status.textContent = "قلم به فرم اصلی هزینه منتقل شد. پس از بررسی، فقط با دکمه ثبت معمول چرتکه ذخیره می‌شود.";
          } else {
            status.textContent = "انتقال انجام نشد: " + ((result && result.reason) || "فرم هزینه در دسترس نیست.");
          }
        });
        row.appendChild(transfer);
        itemsRoot.appendChild(row);
      });
    }

    startButton.addEventListener("click", () => {
      if (!window.ChortkehReceiptSpeech.isAvailable()) {
        status.textContent = "سرویس تشخیص گفتار در این گوشی در دسترس نیست.";
        return;
      }
      partial = "";
      active = true;
      finishButton.disabled = false;
      startButton.disabled = true;
      status.textContent = "در حال آماده‌سازی تشخیص گفتار فارسی...";
      showTranscript();
      window.ChortkehReceiptSpeech.start("fa-IR", {
        onPartial: text => { partial = String(text || ""); status.textContent = "گوش می‌دهم؛ می‌توانی اقلام را پشت سر هم بخوانی."; showTranscript(); },
        onResult: text => {
          const finalText = String(text || "").trim();
          if (finalText) transcript = [transcript, finalText].filter(Boolean).join(" ");
          partial = "";
          active = false;
          startButton.disabled = false;
          finishButton.disabled = true;
          status.textContent = "این بخش از گفتار دریافت شد. برای ادامه، دوباره «شروع / ادامه گفتار» را بزن یا اقلام را تبدیل کن.";
          showTranscript();
        },
        onError: error => {
          active = false;
          startButton.disabled = false;
          finishButton.disabled = true;
          status.textContent = (error && error.message) || "خطا در تشخیص گفتار.";
          showTranscript();
        },
        onStatus: state => {
          if (state === "ready" || state === "listening" || state === "speaking") {
            active = true;
            finishButton.disabled = false;
            startButton.disabled = true;
            status.textContent = "گوش می‌دهم؛ اقلام را پشت سر هم بخوان.";
          } else if (state === "processing") {
            status.textContent = "گفتار دریافت شد؛ در حال تکمیل متن...";
          }
        }
      });
    });

    finishButton.addEventListener("click", () => {
      if (!active) return;
      status.textContent = "درخواست پایان گفتار ارسال شد؛ منتظر نتیجه نهایی...";
      window.ChortkehReceiptSpeech.stop();
    });

    convertButton.addEventListener("click", () => {
      if (active || !transcript.trim()) return;
      try {
        const rows = JSON.parse(window.ChortkehSpeech.parseTranscript(transcript));
        renderCandidates(rows);
        status.textContent = rows.length ? "اقلام استخراج شدند؛ هر مورد را پیش از انتقال بررسی کن." : "قلم قابل‌استخراجی پیدا نشد؛ متن را بررسی و دوباره امتحان کن.";
      } catch (error) {
        renderCandidates([]);
        status.textContent = "تبدیل متن به اقلام ناموفق بود.";
      }
    });

    clearButton.addEventListener("click", () => {
      if (active) window.ChortkehReceiptSpeech.cancel();
      transcript = "";
      partial = "";
      active = false;
      candidates = [];
      startButton.disabled = false;
      finishButton.disabled = true;
      convertButton.disabled = true;
      transcriptField.value = "";
      itemsRoot.replaceChildren();
      status.textContent = "متن و اقلام پاک شدند؛ آماده فاکتور تازه.";
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountReceiptPanel, { once: true });
  } else {
    mountReceiptPanel();
  }
})(window, document);
