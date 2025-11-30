# Original Gemini Implementation Notes

These are the original notes from Gemini that were used as a starting point for this extension. 
**Note**: Several corrections were made to address technical issues - see the main implementation for the corrected version.

---

To make this automatic (no clicking required) and support **Single Page Application (SPA)** behavior (where you navigate between pages without a full reload), we need to change the architecture slightly.

We will move from an "Action" extension (popup) to a **Content Script** extension. We will also add logic to detect when you navigate to a run page, even if the page doesn't reload.

### Key Changes

1.  **`manifest.json`**: Now strictly defines your domain so it loads automatically.
2.  **`monitor.js`**: Now includes a "Navigator Watcher" to detect when you click from the Dashboard into a Run.
3.  **Removed**: `popup.html` and `popup.js` (no longer needed).

### 1. `manifest.json`

We remove `activeTab` and replace it with `content_scripts`.
**Important:** I have added your specific domain here. If you change domains later, you just update the `matches` line in this file.

```json
{
  "manifest_version": 3,
  "name": "Prefect Auto-Watcher",
  "version": "2.0",
  "description": "Automatically monitors Prefect runs on open tabs.",
  "permissions": [
    "notifications"
  ],
  "content_scripts": [
    {
      "matches": [
        "https://prefect.infra..dev/*"
      ],
      "js": ["monitor.js"],
      "run_at": "document_idle"
    }
  ],
  "background": {
    "service_worker": "background.js"
  },
  "web_accessible_resources": [
    {
      "resources": ["alert.mp3"],
      "matches": ["<all_urls>"]
    }
  ]
}
```

### 2. `monitor.js` (The Auto-Pilot)

This script now has two jobs:

1.  **Watch the URL:** Checks every second to see if you have navigated to a Flow Run page.
2.  **Watch the API:** Once on a run page, it polls the status.

```javascript
(function() {
    console.log("Prefect Auto-Watcher: Loaded on page.");

    let currentRunId = null;
    let pollInterval = null;
    let lastState = null;

    // --- HELPER: Extract ID from URL ---
    function getRunIdFromUrl() {
        // Looks for UUID in the path segments
        const pathSegments = window.location.pathname.split('/');
        return pathSegments.find(segment => 
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segment)
        );
    }

    // --- LOGIC: Status Poller ---
    async function checkRunStatus(runId) {
        try {
            // Check if we are still on the right page (user might have clicked away)
            if (getRunIdFromUrl() !== runId) return;

            const apiUrl = `/api/flow_runs/${runId}`;
            const response = await fetch(apiUrl, { headers: { 'Accept': 'application/json' } });
            
            if (!response.ok) return;

            const data = await response.json();
            const currentState = data.state ? data.state.name : "Unknown";
            const runName = data.name || "Flow Run";

            // If this is the first check for this ID, just set state and return
            // so we don't alert on things that were already finished when we arrived.
            if (lastState === null) {
                lastState = currentState;
                console.log(`Watcher: Initial state for ${runName} is ${currentState}`);
                return;
            }

            if (lastState !== currentState) {
                console.log(`Watcher: State changed ${lastState} -> ${currentState}`);
                
                // Play Sound
                const url = chrome.runtime.getURL('alert.mp3');
                const audio = new Audio(url);
                audio.play().catch(e => console.log("Audio autoplay blocked (user hasn't interacted with tab yet)."));

                // Send Notification
                chrome.runtime.sendMessage({
                    type: "notify",
                    title: `Run ${currentState}`,
                    message: `${runName} is now ${currentState}`
                });

                lastState = currentState;
            }
        } catch (e) {
            console.error("Watcher polling error:", e);
        }
    }

    // --- LOGIC: State Machine ---
    function startMonitoring(runId) {
        console.log(`Watcher: Locked on Run ID ${runId}`);
        currentRunId = runId;
        lastState = null; // Reset state tracking for new run
        
        // Poll every 3 seconds
        checkRunStatus(runId); // Immediate check
        pollInterval = setInterval(() => checkRunStatus(runId), 3000);
    }

    function stopMonitoring() {
        if (currentRunId) {
            console.log("Watcher: Stopped monitoring.");
            currentRunId = null;
            lastState = null;
            clearInterval(pollInterval);
        }
    }

    // --- MAIN LOOP: Detect URL Changes (SPA Support) ---
    // We check the URL every 1 second to see if the user navigated
    setInterval(() => {
        const foundId = getRunIdFromUrl();

        if (foundId && foundId !== currentRunId) {
            // Case A: User navigated TO a run page (or switched runs)
            stopMonitoring(); // Stop old one if exists
            startMonitoring(foundId); // Start new one
        } 
        else if (!foundId && currentRunId) {
            // Case B: User navigated AWAY from a run page (to dashboard etc)
            stopMonitoring();
        }
    }, 1000);

})();
```

### 3. `background.js` (Unchanged)

Handles the notifications.

```javascript
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === "notify") {
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icon.png", 
      title: request.title,
      message: request.message,
      priority: 2
    });
  }
});
```

### How to use this Version

1.  **Replace files:** Overwrite `manifest.json` and `monitor.js` in your folder. Delete `popup.html` and `popup.js` (you don't need them anymore).
2.  **Reload Extension:** Go to `chrome://extensions` and hit the refresh icon on your extension.
3.  **Done:**
    * Open `https://prefect.infra..dev/`.
    * Click on any Flow Run.
    * The extension automatically detects the ID and starts watching.
    * If you click "Dashboard" (leaving the run), it stops watching.
    * If you open 5 tabs with 5 different runs, it watches all of them independently.

### How to change the URL later

If you change your hosting to `https://prefect.internal.corp/`:

1.  Open `manifest.json`.
2.  Change `https://prefect.infra..dev/*` to `https://prefect.internal.corp/*`.
3.  Go to `chrome://extensions` and click the **Refresh** icon.

---

## Corrections Made in Final Implementation

The following issues were identified and corrected:

1. **URL Change Detection**: The Gemini version uses `setInterval` every 1 second to check URL changes. This is inefficient. The corrected version intercepts `history.pushState` and `history.replaceState`, and listens to `popstate` events for immediate detection.

2. **Audio Playback Location**: The Gemini notes correctly place audio in the content script (not background), which is correct since service workers cannot play audio.

3. **web_accessible_resources Format**: The manifest format is correct for Manifest V3.

4. **Missing Configuration**: Added configurable poll intervals, state-to-sound mapping, and debug options.

5. **Terminal State Handling**: Added logic to stop polling when a run reaches a terminal state (Completed, Failed, Cancelled, Crashed).

