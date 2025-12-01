/**
 * Prefect Run Notifier - Background Service Worker
 * 
 * Handles system notifications from the content script.
 * Note: Audio playback is handled in the content script because
 * service workers cannot play audio directly.
 */

console.log("[Prefect Notifier] Background service worker loading...");

// Log when the service worker starts
console.log("[Prefect Notifier] Background service worker started");

// Listen for messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("[Prefect Notifier] Message received:", message, "from:", sender);
  
  if (message.type === "notify") {
    console.log("[Prefect Notifier] Creating notification:", {
      title: message.title,
      message: message.message
    });
    
    const iconUrl = chrome.runtime.getURL("icons/icon48.png");
    console.log("[Prefect Notifier] Icon URL:", iconUrl);
    
    // Create system notification
    chrome.notifications.create({
      type: "basic",
      iconUrl: iconUrl,
      title: message.title || "Prefect Run Update",
      message: message.message || "",
      priority: 2
    }, (notificationId) => {
      if (chrome.runtime.lastError) {
        console.error("[Prefect Notifier] Error creating notification:", chrome.runtime.lastError);
      } else {
        console.log("[Prefect Notifier] Notification created successfully:", notificationId);
      }
    });
    
    // Send response
    if (sendResponse) {
      sendResponse({ success: true });
    }
  } else {
    console.log("[Prefect Notifier] Unknown message type:", message.type);
  }
  
  // Return true to indicate we will send a response asynchronously
  return true;
});

// Log extension installation/startup
chrome.runtime.onInstalled.addListener((details) => {
  console.log("[Prefect Notifier] Extension installed/updated:", details);
});

console.log("[Prefect Notifier] Background service worker ready");

