/*
 * JavaScript facade for Android SpeechRecognizer.
 * Loaded only after the receipt-reader feature flag is explicitly enabled.
 */
(function (window) {
  "use strict";
  if (window.CHORTEKH_RECEIPT_READER_ENABLED !== true) return;
  if (!window.ChortkehSpeech) return;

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
})(window);
