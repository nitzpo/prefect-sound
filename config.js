/**
 * Prefect Run Notifier - Configuration
 * 
 * Configuration is loaded from chrome.storage (set via options page).
 * Falls back to these defaults if no stored configuration exists.
 */

// Default configuration (used as fallback)
const DEFAULT_CONFIG = {
  // Prefect instance URLs to monitor (can be patterns like "https://prefect*/*" or full URLs)
  prefectUrls: ["https://prefect*/*"],
  
  // How often to poll the Prefect API for status updates (in milliseconds)
  pollInterval: 3000, // 3 seconds

  // Map of Prefect run states to sound files
  // Sound files should be placed in the sounds/ directory
  // Set to null to disable sound for a state
  stateToSound: {
    "Completed": "sounds/success.wav",
    "Failed": "sounds/failure.wav",
    "Running": "sounds/running.wav",
    "Pending": "sounds/running.wav",
    "Scheduled": null, // No sound for scheduled
    "Cancelled": "sounds/cancelled.wav",
    "Cancelling": null, // No sound for cancelling
    "Crashed": "sounds/failure.wav",
    "Paused": null, // No sound for paused
    "AwaitingRetry": "sounds/running.wav", // Retry pending - use running sound
  },

  // Control which states trigger notifications and sounds
  // Set to false to disable notifications/sounds for a specific state
  // When disabled, both sound and notification are disabled for that state
  enabledStates: {
    "Completed": true,
    "Failed": true,
    "Running": true,
    "Pending": false, // Disabled by default
    "Scheduled": false,
    "Cancelled": true,
    "Cancelling": false,
    "Crashed": true,
    "Paused": false,
    "AwaitingRetry": false, // Disabled by default
  },

  // Terminal states - these indicate a run has finished
  terminalStates: ["Completed", "Failed", "Cancelled", "Crashed"],

  // Whether to show system notifications (in addition to sounds)
  showNotifications: true,

  // Whether to play sounds
  playSounds: true,

  // Debug mode - logs additional information to console
  debug: false,

  // Verbose debug mode - logs very detailed information including API responses,
  // navigation events, and function calls. Set to false to reduce console noise.
  verboseDebug: false,
};

// Initialize CONFIG with defaults (will be updated from storage)
let CONFIG = { ...DEFAULT_CONFIG };

// Load configuration from chrome.storage
if (typeof chrome !== "undefined" && chrome.storage) {
  chrome.storage.sync.get("prefectNotifierConfig", (result) => {
    if (result.prefectNotifierConfig) {
      // Merge stored config with defaults to ensure all properties exist
      // Note: stateToSound is always from DEFAULT_CONFIG (not user-editable)
      const storedConfig = result.prefectNotifierConfig;
      CONFIG = {
        ...DEFAULT_CONFIG,
        ...storedConfig,
        prefectUrls: storedConfig.prefectUrls || DEFAULT_CONFIG.prefectUrls,
        enabledStates: {
          ...DEFAULT_CONFIG.enabledStates,
          ...(storedConfig.enabledStates || {}),
        },
        // stateToSound always comes from DEFAULT_CONFIG (not saved/loaded from storage)
        stateToSound: DEFAULT_CONFIG.stateToSound,
        terminalStates: DEFAULT_CONFIG.terminalStates,
      };
      console.log("[Prefect Notifier] Configuration loaded from storage");
    } else {
      console.log("[Prefect Notifier] Using default configuration");
    }
    
    // Dispatch event to notify that config is ready
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("prefectNotifierConfigReady"));
    }
  });
  
  // Listen for config changes from options page
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "sync" && changes.prefectNotifierConfig) {
      const newConfig = changes.prefectNotifierConfig.newValue;
      if (newConfig) {
        CONFIG = {
          ...DEFAULT_CONFIG,
          ...newConfig,
          prefectUrls: newConfig.prefectUrls || DEFAULT_CONFIG.prefectUrls,
          enabledStates: {
            ...DEFAULT_CONFIG.enabledStates,
            ...(newConfig.enabledStates || {}),
          },
          // stateToSound always comes from DEFAULT_CONFIG (not saved/loaded from storage)
          stateToSound: DEFAULT_CONFIG.stateToSound,
          terminalStates: DEFAULT_CONFIG.terminalStates,
        };
        console.log("[Prefect Notifier] Configuration updated from storage");
        
        // Dispatch event to notify that config was updated
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("prefectNotifierConfigUpdated"));
        }
      }
    }
  });
} else {
  console.log("[Prefect Notifier] chrome.storage not available, using defaults");
}

