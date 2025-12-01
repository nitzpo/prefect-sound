/**
 * Prefect Run Notifier - Content Script
 * 
 * This script runs on Prefect pages and monitors flow run status changes.
 * It uses SPA navigation detection and API polling to track run states.
 */

(function() {
  "use strict";

  // Always log initialization (critical)
  console.log("[Prefect Notifier] Content script loading...");

  // State tracking
  let currentRunId = null;
  let pollInterval = null;
  let lastState = null;
  let urlCheckInterval = null;
  let lastCheckedUrl = null;

  // UUID regex pattern for Prefect run IDs
  const UUID_REGEX = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

  /**
   * Check if current URL matches any configured Prefect URLs
   */
  function isUrlAllowed() {
    if (!CONFIG || !CONFIG.prefectUrls || CONFIG.prefectUrls.length === 0) {
      // Default: allow if no URLs configured (backward compatibility)
      return true;
    }
    
    const currentUrl = window.location.href;
    const currentOrigin = window.location.origin;
    const currentHostname = window.location.hostname;
    
    return CONFIG.prefectUrls.some(urlPattern => {
      // Handle wildcard patterns like "https://prefect*/*" or "https://*.prefect.io/*"
      if (urlPattern.includes("*")) {
        // Escape special regex characters except *
        let pattern = urlPattern
          .replace(/[.+?^${}()|[\]\\]/g, '\\$&') // Escape regex special chars
          .replace(/\*/g, '.*'); // Convert * to .*
        const regex = new RegExp("^" + pattern);
        return regex.test(currentUrl) || regex.test(currentOrigin);
      }
      
      // Handle exact URLs or prefixes
      if (urlPattern.endsWith("/*")) {
        // Pattern like "https://example.com/*" - match origin
        const baseUrl = urlPattern.slice(0, -2); // Remove "/*"
        return currentOrigin.startsWith(baseUrl) || currentUrl.startsWith(baseUrl);
      }
      
      // Exact match or prefix match
      return currentUrl.startsWith(urlPattern) || currentOrigin.startsWith(urlPattern);
    });
  }

  /**
   * Verbose log - logs detailed debugging info (configurable)
   */
  function verboseLog(...args) {
    if (CONFIG && CONFIG.verboseDebug) {
      console.log("[Prefect Notifier]", new Date().toISOString(), ...args);
    }
  }

  /**
   * Log helper that respects debug setting
   */
  function log(...args) {
    if (CONFIG && CONFIG.debug) {
      console.log("[Prefect Notifier]", ...args);
    }
  }

  /**
   * Critical log - always logs (for essential errors/warnings)
   */
  function criticalLog(...args) {
    console.log("[Prefect Notifier]", ...args);
  }

  /**
   * Extract run ID from current URL
   * Looks for UUID pattern in URL path segments
   */
  function getRunIdFromUrl() {
    const pathname = window.location.pathname;
    const fullUrl = window.location.href;
    
    verboseLog("getRunIdFromUrl() called", { pathname, fullUrl });
    
    // Check if we're on a flow-runs or runs page
    if (!pathname.includes("/flow-runs/") && !pathname.includes("/runs/")) {
      verboseLog("Not on a flow-runs or runs page");
      return null;
    }

    // Find UUID in the path
    const match = pathname.match(UUID_REGEX);
    const runId = match ? match[0] : null;
    verboseLog("Extracted run ID:", runId);
    return runId;
  }

  /**
   * Play notification sound for a given state
   */
  function playSound(state) {
    verboseLog("playSound() called", { state, hasConfig: !!CONFIG, playSounds: CONFIG?.playSounds });
    
    if (!CONFIG) {
      criticalLog("ERROR: CONFIG not available in playSound()");
      return;
    }
    
    if (!CONFIG.playSounds) {
      verboseLog("Sounds are disabled in config");
      return;
    }

    const soundFile = CONFIG.stateToSound[state];
    verboseLog("Sound file for state:", { state, soundFile });
    
    if (!soundFile) {
      log(`No sound configured for state: ${state}`);
      return;
    }

    try {
      // Check if extension context is still valid
      if (!chrome.runtime || !chrome.runtime.id) {
        criticalLog("Extension context invalidated - please reload the page");
        return;
      }
      
      const url = chrome.runtime.getURL(soundFile);
      verboseLog("Playing sound:", url);
      const audio = new Audio(url);
      audio.play().then(() => {
        verboseLog("Sound played successfully");
      }).catch(e => {
        if (e.message && e.message.includes("Extension context invalidated")) {
          criticalLog("Extension was reloaded - please reload this page to restore functionality");
        } else {
          criticalLog("Audio play failed:", e.message);
          verboseLog("Audio autoplay may be blocked - try interacting with the page first");
        }
      });
    } catch (e) {
      if (e.message && e.message.includes("Extension context invalidated")) {
        criticalLog("Extension was reloaded - please reload this page to restore functionality");
      } else {
        criticalLog("Error creating/playing sound:", e);
      }
    }
  }

  /**
   * Send notification to background script
   */
  function sendNotification(title, message) {
    verboseLog("sendNotification() called", { title, message, hasConfig: !!CONFIG, showNotifications: CONFIG?.showNotifications });
    
    if (!CONFIG) {
      criticalLog("ERROR: CONFIG not available in sendNotification()");
      return;
    }
    
    if (!CONFIG.showNotifications) {
      verboseLog("Notifications are disabled in config");
      return;
    }

    try {
      // Check if extension context is still valid
      if (!chrome.runtime || !chrome.runtime.id) {
        criticalLog("Extension context invalidated - please reload the page");
        return;
      }
      
      verboseLog("Sending message to background:", { type: "notify", title, message });
      chrome.runtime.sendMessage({
        type: "notify",
        title: title,
        message: message
      }, (response) => {
        if (chrome.runtime.lastError) {
          const errorMsg = chrome.runtime.lastError.message;
          if (errorMsg && errorMsg.includes("Extension context invalidated")) {
            criticalLog("Extension was reloaded - please reload this page to restore functionality");
          } else {
            criticalLog("Error sending notification:", errorMsg);
          }
        } else {
          verboseLog("Notification sent successfully, response:", response);
        }
      });
    } catch (e) {
      if (e.message && e.message.includes("Extension context invalidated")) {
        criticalLog("Extension was reloaded - please reload this page to restore functionality");
      } else {
        criticalLog("Error sending notification:", e);
      }
    }
  }

  /**
   * Check if a state is enabled for notifications/sounds
   */
  function isStateEnabled(state) {
    if (!CONFIG || !CONFIG.enabledStates) {
      // If enabledStates not configured, default to enabled
      return true;
    }
    // Check if state is explicitly disabled
    if (CONFIG.enabledStates.hasOwnProperty(state)) {
      return CONFIG.enabledStates[state] === true;
    }
    // Default to enabled if not specified
    return true;
  }

  /**
   * Handle state change - play sound and send notification
   */
  function handleStateChange(runName, oldState, newState) {
    log(`State changed: ${oldState} → ${newState} for run "${runName}"`);

    // Check if this state is enabled for notifications/sounds
    if (!isStateEnabled(newState)) {
      verboseLog(`State "${newState}" is disabled in config, skipping notification/sound`);
      return;
    }

    // Play sound for the new state
    playSound(newState);

    // Send system notification
    const isTerminal = CONFIG && CONFIG.terminalStates && CONFIG.terminalStates.includes(newState);
    const title = isTerminal 
      ? `Prefect Run ${newState}: ${runName}` 
      : `Prefect Run State Changed: ${runName}`;
    const message = `${oldState || "Unknown"} → ${newState}`;
    sendNotification(title, message);
  }

  /**
   * Poll the Prefect API for run status
   */
  async function checkRunStatus(runId) {
    verboseLog("checkRunStatus() called", { runId, currentRunId, lastState });
    
    try {
      // Verify we're still on the same run page
      const currentUrlRunId = getRunIdFromUrl();
      if (currentUrlRunId !== runId) {
        verboseLog("No longer on run page", { expectedRunId: runId, currentUrlRunId });
        log("No longer on run page, stopping poll");
        stopMonitoring();
        return;
      }

      // Prefect API endpoint - adjust if your instance uses a different path
      // Common variations: /api/flow_runs/, /api/v1/flow_runs/, /api/v2/flow_runs/
      const apiUrl = `/api/flow_runs/${runId}`;
      verboseLog("Fetching API:", apiUrl);
      
      const response = await fetch(apiUrl, {
        headers: { "Accept": "application/json" }
      });

      verboseLog("API response:", { status: response.status, ok: response.ok, statusText: response.statusText });

      if (!response.ok) {
        verboseLog(`API request failed: ${response.status}`, await response.text().catch(() => "Could not read error body"));
        log(`API request failed: ${response.status}`);
        return;
      }

      const data = await response.json();
      verboseLog("API data received:", data);
      
      const currentState = data.state ? data.state.name : "Unknown";
      const runName = data.name || "Flow Run";
      
      verboseLog("Extracted state info:", { currentState, runName, lastState, stateObject: data.state });

      // First check - just store state, don't alert
      // This prevents alerting on already-finished runs when you first navigate to them
      if (lastState === null) {
        lastState = currentState;
        verboseLog(`Initial state for "${runName}": ${currentState}`);
        log(`Initial state for "${runName}": ${currentState}`);
        return;
      }

      // Check for state change
      if (lastState !== currentState) {
        verboseLog("STATE CHANGE DETECTED!", { oldState: lastState, newState: currentState, runName });
        handleStateChange(runName, lastState, currentState);
        lastState = currentState;

        // If we've reached a terminal state, we can stop polling
        if (CONFIG && CONFIG.terminalStates && CONFIG.terminalStates.includes(currentState)) {
          verboseLog(`Run reached terminal state: ${currentState}, stopping poll`);
          log(`Run reached terminal state: ${currentState}, stopping poll`);
          stopMonitoring();
        }
      } else {
        verboseLog("No state change", { currentState, lastState });
      }
    } catch (e) {
      verboseLog("Error polling run status:", e, e.stack);
      log("Error polling run status:", e);
    }
  }

  /**
   * Start monitoring a specific run
   */
  function startMonitoring(runId) {
    verboseLog("startMonitoring() called", { runId, currentRunId, hasPollInterval: !!pollInterval });
    log(`Starting monitoring for run: ${runId}`);
    
    // Stop any existing monitoring first
    if (pollInterval) {
      verboseLog("Clearing existing poll interval");
      clearInterval(pollInterval);
      pollInterval = null;
    }
    
    currentRunId = runId;
    lastState = null; // Reset state tracking for new run

    // Immediate first check
    verboseLog("Performing immediate first check");
    checkRunStatus(runId);

    // Set up polling interval
    const pollIntervalMs = (CONFIG && CONFIG.pollInterval) ? CONFIG.pollInterval : 3000;
    verboseLog("Setting up poll interval", { pollIntervalMs, hasConfig: !!CONFIG, configPollInterval: CONFIG?.pollInterval });
    pollInterval = setInterval(() => {
      verboseLog("Poll interval tick");
      checkRunStatus(runId);
    }, pollIntervalMs);
    
    verboseLog("Monitoring started", { runId, pollIntervalMs });
  }

  /**
   * Stop monitoring current run
   */
  function stopMonitoring() {
    verboseLog("stopMonitoring() called", { currentRunId, hasPollInterval: !!pollInterval });
    
    if (currentRunId) {
      log(`Stopping monitoring for run: ${currentRunId}`);
      currentRunId = null;
      lastState = null;
      if (pollInterval) {
        verboseLog("Clearing poll interval");
        clearInterval(pollInterval);
        pollInterval = null;
      }
      verboseLog("Monitoring stopped");
    } else {
      verboseLog("No monitoring to stop");
    }
  }

  /**
   * Cleanup function - stops all intervals
   */
  function cleanup() {
    if (pollInterval) {
      clearInterval(pollInterval);
      pollInterval = null;
    }
    if (urlCheckInterval) {
      clearInterval(urlCheckInterval);
      urlCheckInterval = null;
    }
  }

  /**
   * Handle URL changes (SPA navigation)
   */
  function handleUrlChange() {
    const currentUrl = window.location.href;
    verboseLog("handleUrlChange() called", { 
      currentUrl, 
      pathname: window.location.pathname,
      currentRunId,
      lastCheckedUrl
    });
    
    // Update last checked URL
    lastCheckedUrl = currentUrl;
    
    const runId = getRunIdFromUrl();
    verboseLog("URL change handler", { runId, currentRunId });

    if (runId && runId !== currentRunId) {
      // Navigated to a (different) run page
      verboseLog("Navigated TO run page", { runId, previousRunId: currentRunId });
      log(`Detected navigation to run page: ${runId}`);
      stopMonitoring();
      startMonitoring(runId);
    } else if (!runId && currentRunId) {
      // Navigated away from run page
      verboseLog("Navigated AWAY from run page", { previousRunId: currentRunId });
      log("Navigated away from run page");
      stopMonitoring();
    } else if (runId === currentRunId) {
      verboseLog("Still on same run page", { runId });
    } else if (runId && !currentRunId) {
      // We're on a run page but not monitoring - start monitoring
      verboseLog("On run page but not monitoring, starting", { runId });
      log(`Starting monitoring for run: ${runId}`);
      startMonitoring(runId);
    } else {
      verboseLog("Not on a run page and not monitoring", { runId, currentRunId });
    }
  }

  /**
   * Set up SPA navigation detection
   */
  function setupNavigationDetection() {
    verboseLog("setupNavigationDetection() called");
    
    // Intercept history.pushState for SPA navigation
    const originalPushState = history.pushState;
    history.pushState = function() {
      verboseLog("history.pushState intercepted", { 
        state: arguments[0], 
        title: arguments[1], 
        url: arguments[2],
        currentUrl: window.location.href 
      });
      originalPushState.apply(this, arguments);
      handleUrlChange();
    };

    // Intercept history.replaceState as well
    const originalReplaceState = history.replaceState;
    history.replaceState = function() {
      verboseLog("history.replaceState intercepted", { 
        state: arguments[0], 
        title: arguments[1], 
        url: arguments[2],
        currentUrl: window.location.href 
      });
      originalReplaceState.apply(this, arguments);
      handleUrlChange();
    };

    // Listen for back/forward navigation
    window.addEventListener("popstate", (event) => {
      verboseLog("popstate event fired", { 
        state: event.state,
        currentUrl: window.location.href 
      });
      handleUrlChange();
    });

    // Fallback: Periodically check URL for changes (in case SPA uses different navigation)
    // This catches navigation that doesn't trigger pushState/popState
    lastCheckedUrl = window.location.href;
    urlCheckInterval = setInterval(() => {
      const currentUrl = window.location.href;
      if (currentUrl !== lastCheckedUrl) {
        verboseLog("URL changed (periodic check)", { 
          oldUrl: lastCheckedUrl, 
          newUrl: currentUrl 
        });
        lastCheckedUrl = currentUrl;
        handleUrlChange();
      }
    }, 1000); // Check every second

    // Also check when page becomes visible (user switches back to tab)
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        verboseLog("Page became visible, checking URL");
        const currentUrl = window.location.href;
        if (currentUrl !== lastCheckedUrl) {
          verboseLog("URL changed while tab was hidden", { 
            oldUrl: lastCheckedUrl, 
            newUrl: currentUrl 
          });
          lastCheckedUrl = currentUrl;
          handleUrlChange();
        } else {
          // Even if URL didn't change, check if we should be monitoring
          handleUrlChange();
        }
      }
    });

    // Watch for DOM changes that might indicate navigation
    // Some SPAs update the DOM without changing URL immediately
    const domObserver = new MutationObserver(() => {
      // Only check if we're not already monitoring or if URL might have changed
      if (!currentRunId || window.location.href !== lastCheckedUrl) {
        const currentUrl = window.location.href;
        if (currentUrl !== lastCheckedUrl) {
          verboseLog("URL changed (DOM observer)", { 
            oldUrl: lastCheckedUrl, 
            newUrl: currentUrl 
          });
          lastCheckedUrl = currentUrl;
          handleUrlChange();
        }
      }
    });

    // Observe the document body for changes
    domObserver.observe(document.body, {
      childList: true,
      subtree: true
    });

    verboseLog("Navigation detection set up (pushState, popState, periodic check, visibility, DOM observer)");
    log("Navigation detection set up");
  }

  /**
   * Reload configuration from storage
   */
  async function reloadConfig() {
    if (typeof chrome !== "undefined" && chrome.storage) {
      try {
        const result = await chrome.storage.sync.get("prefectNotifierConfig");
        if (result.prefectNotifierConfig) {
          // Merge with defaults (stateToSound always from DEFAULT_CONFIG)
          const storedConfig = result.prefectNotifierConfig;
          Object.assign(CONFIG, {
            ...CONFIG,
            ...storedConfig,
            prefectUrls: storedConfig.prefectUrls || CONFIG.prefectUrls,
            enabledStates: {
              ...CONFIG.enabledStates,
              ...(storedConfig.enabledStates || {}),
            },
            // stateToSound always comes from DEFAULT_CONFIG (not saved/loaded from storage)
            stateToSound: CONFIG.stateToSound,
            terminalStates: CONFIG.terminalStates,
          });
          log("Configuration reloaded from storage");
          
          // Check if URL is still allowed after config change
          if (!isUrlAllowed()) {
            log("Current URL no longer matches configured Prefect URLs, stopping monitoring");
            stopMonitoring();
            return;
          }
          
          // Update poll interval if monitoring is active
          if (pollInterval && currentRunId) {
            const pollIntervalMs = CONFIG.pollInterval || 3000;
            stopMonitoring();
            startMonitoring(currentRunId);
          }
        }
      } catch (error) {
        criticalLog("Error reloading config:", error);
      }
    }
  }

  /**
   * Initialize the content script
   */
  function init() {
    verboseLog("=== INITIALIZATION START ===");
    verboseLog("Initializing on", window.location.href);
    verboseLog("CONFIG available:", typeof CONFIG !== "undefined");
    verboseLog("CONFIG contents:", CONFIG);
    verboseLog("Chrome runtime available:", typeof chrome !== "undefined" && typeof chrome.runtime !== "undefined");
    
    if (typeof CONFIG === "undefined") {
      criticalLog("ERROR: CONFIG is not defined! Make sure config.js loads before content.js");
      verboseLog("CONFIG check failed - extension may not work properly");
      return; // Don't continue if config is not available
    }
    
    // Set up event listeners first (before URL check) so we can handle config loading
    let configLoaded = false;
    let initCompleted = false;
    
    function tryInitialize() {
      // Check if current URL is allowed
      if (!isUrlAllowed()) {
        if (configLoaded || initCompleted) {
          // Only log if we've already tried once or config is loaded
          verboseLog("Current URL does not match configured Prefect URLs, extension disabled");
          log("Extension disabled: Current URL does not match any configured Prefect URLs");
        }
        return false; // Don't initialize if URL is not allowed
      }
      
      if (initCompleted) {
        return true; // Already initialized
      }
      
      log("CONFIG loaded successfully", {
        pollInterval: CONFIG.pollInterval,
        playSounds: CONFIG.playSounds,
        showNotifications: CONFIG.showNotifications,
        debug: CONFIG.debug,
        verboseDebug: CONFIG.verboseDebug,
        terminalStates: CONFIG.terminalStates,
        prefectUrls: CONFIG.prefectUrls
      });
      verboseLog("Full CONFIG:", CONFIG);

      // Set up navigation detection for SPA
      setupNavigationDetection();

      // Check if we're already on a run page
      verboseLog("Checking initial URL state");
      handleUrlChange();
      
      verboseLog("=== INITIALIZATION COMPLETE ===");
      log("Extension initialized on", window.location.href);
      criticalLog("Prefect Notifier ready. Debug:", CONFIG?.debug, "Verbose:", CONFIG?.verboseDebug);
      
      initCompleted = true;
      return true;
    }
    
    // Try to initialize with current config (may be defaults)
    tryInitialize();
    
    // Wait for config to be ready from storage (if available)
    if (typeof window !== "undefined") {
      window.addEventListener("prefectNotifierConfigReady", () => {
        configLoaded = true;
        log("Configuration ready from storage");
        
        // Re-check URL with loaded config
        if (!isUrlAllowed()) {
          log("Current URL does not match configured Prefect URLs after config load");
          if (initCompleted) {
            // Stop monitoring if we were already running
            stopMonitoring();
          }
          return;
        }
        
        // If we haven't initialized yet, try now
        if (!initCompleted) {
          tryInitialize();
        } else {
          // Restart monitoring if active to apply new config
          if (currentRunId) {
            const runId = currentRunId;
            stopMonitoring();
            startMonitoring(runId);
          }
        }
      });
      
      // Listen for config updates
      window.addEventListener("prefectNotifierConfigUpdated", () => {
        log("Configuration updated, reloading...");
        reloadConfig();
      });
    }
  }

  // Start the extension
  verboseLog("Content script executing, calling init()");
  
  // Wait a bit for CONFIG to be available if it's not loaded yet
  if (typeof CONFIG === "undefined") {
    verboseLog("CONFIG not available immediately, waiting...");
    setTimeout(() => {
      verboseLog("Retrying init after delay");
      if (typeof CONFIG === "undefined") {
        criticalLog("CRITICAL: CONFIG still not available after delay!");
        criticalLog("Check that config.js is loaded before content.js in manifest.json");
      } else {
        verboseLog("CONFIG now available, initializing");
        init();
      }
    }, 100);
  } else {
    init();
  }

})();

