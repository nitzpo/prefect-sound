/**
 * Prefect Run Notifier - Background Service Worker
 * 
 * Handles system notifications from the content script.
 * Note: Audio playback is handled in the content script because
 * service workers cannot play audio directly.
 */

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "notify") {
    // Create system notification
    chrome.notifications.create({
      type: "basic",
      iconUrl: chrome.runtime.getURL("icons/icon48.png"),
      title: message.title || "Prefect Run Update",
      message: message.message || "",
      priority: 2
    });
  }
});

// Log when the service worker starts
console.log("[Prefect Notifier] Background service worker started");

