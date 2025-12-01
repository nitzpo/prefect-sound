/**
 * Prefect Run Notifier - Configuration
 * 
 * Edit this file to customize the extension behavior.
 */

const CONFIG = {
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
  debug: true,

  // Verbose debug mode - logs very detailed information including API responses,
  // navigation events, and function calls. Set to false to reduce console noise.
  verboseDebug: false,
};

