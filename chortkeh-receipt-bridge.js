/*
 * Chortkeh Receipt Reader -> existing expense form adapter.
 *
 * Integration-only file. It is NOT loaded by the current Chortkeh app.
 * Keep the feature disabled by default. To enable after review, the host app
 * must set window.CHORTKEH_RECEIPT_READER_ENABLED = true before loading this file.
 *
 * This adapter never writes to the database. It only prefills the existing
 * #form expense form; the user's normal submit action performs the save.
 */
(function (window, document) {
  "use strict";

  const FLAG = "CHORTKEH_RECEIPT_READER_ENABLED";

  function isEnabled() {
    return window[FLAG] === true;
  }

  function field(id) {
    return document.getElementById(id);
  }

  function setValue(id, value) {
    const el = field(id);
    if (!el || value === undefined || value === null) return false;
    el.value = String(value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }

  function openExpense(prefill) {
    if (!isEnabled()) {
      return { ok: false, reason: "disabled" };
    }

    const data = prefill && typeof prefill === "object" ? prefill : {};
    const form = field("form");
    const panel = field("expenseFormPanel");
    if (!form || !panel || typeof window.showPage !== "function" ||
        typeof window.toggleExpenseForm !== "function") {
      return { ok: false, reason: "expense-form-unavailable" };
    }

    // Exit any existing edit mode using the app's own reset routine.
    if (typeof window.cancelExpenseEdit === "function") {
      window.cancelExpenseEdit();
    }

    // Reuse the existing expense page and its original form; do not clone it.
    window.showPage("addPage", "expense", null, "ثبت هزینه از فاکتورخوان");
    if (typeof window.setExpenseDate === "function") {
      window.setExpenseDate(data.date || (typeof window.todayLocalISO === "function"
        ? window.todayLocalISO() : ""));
    }

    setValue("title", data.title || "");
    setValue("quantity", data.quantity == null ? "1" : data.quantity);
    // Reuse Chortkeh's existing custom-unit handling instead of assigning
    // directly to the select (which would silently reject unknown units).
    if (typeof window.setExpenseUnit === "function") {
      window.setExpenseUnit(data.unit || "");
    } else {
      setValue("unit", data.unit || "");
    }
    setValue("amount", data.amount == null ? "" : data.amount);
    setValue("description", data.description || "");

    // Use the app's own category/family population functions. No guessed
    // category or person is silently selected when the parser is uncertain.
    if (typeof window.populateCats === "function") {
      window.populateCats(data.category || "", data.subcategory || "");
      // populateCats selects the first category by default. When the parser
      // has no reliable category, force an empty required choice instead.
      if (!data.category) {
        const category = field("category");
        if (category) {
          const blank = document.createElement("option");
          blank.value = "";
          blank.textContent = "انتخاب دسته‌بندی";
          category.insertBefore(blank, category.firstChild);
          category.value = "";
        }
      }
    }
    if (typeof window.populateFamilySelect === "function") {
      window.populateFamilySelect(data.familyMemberId || "");
    }

    window.toggleExpenseForm(true);
    const title = field("title");
    if (title) title.focus();

    return { ok: true, saved: false, requiresUserSubmit: true };
  }

  function disable() {
    window[FLAG] = false;
    return { ok: true, enabled: false };
  }

  window.ChortkehReceiptBridge = Object.freeze({
    isEnabled,
    openExpense,
    disable
  });
})(window, document);
