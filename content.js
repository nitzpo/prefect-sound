/**
 * Prefect Run Notifier - Content Script
 * 
 * This script runs on Prefect pages and monitors flow run status changes.
 * It uses SPA navigation detection and API polling to track run states.
 */

(function() {
  "use strict";

  // State tracking
  let currentRunId = null;
  let pollInterval = null;
  let lastState = null;

  // UUID regex pattern for Prefect run IDs
  const UUID_REGEX = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

  /**
   * Log helper that respects debug setting
   */
  function log(...args) {
    if (CONFIG && CONFIG.debug) {
      console.log("[Prefect Notifier]", ...args);
    }
  }

  /**
   * Extract run ID from current URL
   * Looks for UUID pattern in URL path segments
   */
  function getRunIdFromUrl() {
    const pathname = window.location.pathname;
    
    // Check if we're on a flow-runs or runs page
    if (!pathname.includes("/flow-runs/") && !pathname.includes("/runs/")) {
      return null;
    }

    // Find UUID in the path
    const match = pathname.match(UUID_REGEX);
    return match ? match[0] : null;
  }

  /**
   * Play notification sound for a given state
   */
  function playSound(state) {
    if (!CONFIG || !CONFIG.playSounds) return;

    const soundFile = CONFIG.stateToSound[state];
    if (!soundFile) {
      log(`No sound configured for state: ${state}`);
      return;
    }

    try {
      const url = chrome.runtime.getURL(soundFile);
      const audio = new Audio(url);
      audio.play().catch(e => {
        log("Audio autoplay blocked (user hasn't interacted with tab yet):", e.message);
      });
    } catch (e) {
      log("Error playing sound:", e);
    }
  }

  /**
   * Send notification to background script
   */
  function sendNotification(title, message) {
    if (!CONFIG || !CONFIG.showNotifications) return;

    try {
      chrome.runtime.sendMessage({
        type: "notify",
        title: title,
        message: message
      });
    } catch (e) {
      log("Error sending notification:", e);
    }
  }

  /**
   * Handle state change - play sound and send notification
   */
  function handleStateChange(runName, oldState, newState) {
    log(`State changed: ${oldState} → ${newState} for run "${runName}"`);

    // Play sound for the new state
    playSound(newState);

    // Send system notification
    const isTerminal = CONFIG && CONFIG.terminalStates && CONFIG.terminalStates.includes(newState);
    const title = isTerminal ? `Run ${newState}` : `Run State Changed`;
    const message = `${runName}: ${oldState || "Unknown"} → ${newState}`;
    sendNotification(title, message);
  }

  /**
   * Poll the Prefect API for run status
   */
  async function checkRunStatus(runId) {
    try {
      // Verify we're still on the same run page
      if (getRunIdFromUrl() !== runId) {
        log("No longer on run page, stopping poll");
        stopMonitoring();
        return;
      }

      const apiUrl = `/api/flow_runs/${runId}`;
      const response = await fetch(apiUrl, {
        headers: { "Accept": "application/json" }
      });

      if (!response.ok) {
        log(`API request failed: ${response.status}`);
        return;
      }

      const data = await response.json();
      const currentState = data.state ? data.state.name : "Unknown";
      const runName = data.name || "Flow Run";

      // First check - just store state, don't alert
      // This prevents alerting on already-finished runs when you first navigate to them
      if (lastState === null) {
        lastState = currentState;
        log(`Initial state for "${runName}": ${currentState}`);
        return;
      }

      // Check for state change
      if (lastState !== currentState) {
        handleStateChange(runName, lastState, currentState);
        lastState = currentState;

        // If we've reached a terminal state, we can stop polling
        if (CONFIG && CONFIG.terminalStates && CONFIG.terminalStates.includes(currentState)) {
          log(`Run reached terminal state: ${currentState}, stopping poll`);
          stopMonitoring();
        }
      }
    } catch (e) {
      log("Error polling run status:", e);
    }
  }

  /**
   * Start monitoring a specific run
   */
  function startMonitoring(runId) {
    log(`Starting monitoring for run: ${runId}`);
    currentRunId = runId;
    lastState = null; // Reset state tracking for new run

    // Immediate first check
    checkRunStatus(runId);

    // Set up polling interval
    const pollIntervalMs = (CONFIG && CONFIG.pollInterval) ? CONFIG.pollInterval : 3000;
    pollInterval = setInterval(() => {
      checkRunStatus(runId);
    }, pollIntervalMs);
  }

  /**
   * Stop monitoring current run
   */
  function stopMonitoring() {
    if (currentRunId) {
      log(`Stopping monitoring for run: ${currentRunId}`);
      currentRunId = null;
      lastState = null;
      if (pollInterval) {
        clearInterval(pollInterval);
        pollInterval = null;
      }
    }
  }

  /**
   * Handle URL changes (SPA navigation)
   */
  function handleUrlChange() {
    const runId = getRunIdFromUrl();

    if (runId && runId !== currentRunId) {
      // Navigated to a (different) run page
      stopMonitoring();
      startMonitoring(runId);
    } else if (!runId && currentRunId) {
      // Navigated away from run page
      stopMonitoring();
    }
  }

  /**
   * Set up SPA navigation detection
   */
  function setupNavigationDetection() {
    // Intercept history.pushState for SPA navigation
    const originalPushState = history.pushState;
    history.pushState = function() {
      originalPushState.apply(this, arguments);
      handleUrlChange();
    };

    // Intercept history.replaceState as well
    const originalReplaceState = history.replaceState;
    history.replaceState = function() {
      originalReplaceState.apply(this, arguments);
      handleUrlChange();
    };

    // Listen for back/forward navigation
    window.addEventListener("popstate", handleUrlChange);

    log("Navigation detection set up");
  }

  /**
   * Initialize the content script
   */
  function init() {
    log("Initializing on", window.location.href);

    // Set up navigation detection for SPA
    setupNavigationDetection();

    // Check if we're already on a run page
    handleUrlChange();
  }

  // Start the extension
  init();

})();

