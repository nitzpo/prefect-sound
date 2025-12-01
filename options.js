/**
 * Prefect Run Notifier - Options Page
 * 
 * Handles loading, saving, and managing extension configuration
 */

// Default configuration (matches config.js defaults)
// Note: stateToSound is NOT user-editable and is kept in config.js only
const DEFAULT_CONFIG = {
  prefectUrls: ["https://prefect*/*"], // Default pattern from manifest
  pollInterval: 3000,
  enabledStates: {
    "Completed": true,
    "Failed": true,
    "Running": true,
    "Pending": false,
    "Scheduled": false,
    "Cancelled": true,
    "Cancelling": false,
    "Crashed": true,
    "Paused": false,
    "AwaitingRetry": false,
  },
  showNotifications: true,
  playSounds: true,
  debug: false,
  verboseDebug: false,
};

// All possible Prefect states
const ALL_STATES = [
  "Completed",
  "Failed",
  "Running",
  "Pending",
  "Scheduled",
  "Cancelled",
  "Cancelling",
  "Crashed",
  "Paused",
  "AwaitingRetry",
];

/**
 * Show a status message
 */
function showStatus(message, isError = false) {
  const statusEl = document.getElementById("statusMessage");
  statusEl.textContent = message;
  statusEl.className = `status-message show ${isError ? "error" : "success"}`;
  
  setTimeout(() => {
    statusEl.classList.remove("show");
  }, 3000);
}

/**
 * Load configuration from storage
 */
async function loadConfig() {
  try {
    const result = await chrome.storage.sync.get("prefectNotifierConfig");
    const config = result.prefectNotifierConfig || DEFAULT_CONFIG;
    
    // Merge with defaults to ensure all properties exist
    // Note: stateToSound is NOT loaded from storage (kept in config.js only)
    const mergedConfig = {
      ...DEFAULT_CONFIG,
      ...config,
      prefectUrls: config.prefectUrls || DEFAULT_CONFIG.prefectUrls,
      enabledStates: {
        ...DEFAULT_CONFIG.enabledStates,
        ...(config.enabledStates || {}),
      },
    };
    
    return mergedConfig;
  } catch (error) {
    console.error("Error loading config:", error);
    showStatus("Error loading configuration", true);
    return DEFAULT_CONFIG;
  }
}

/**
 * Save configuration to storage
 */
async function saveConfig(config) {
  try {
    await chrome.storage.sync.set({ prefectNotifierConfig: config });
    return true;
  } catch (error) {
    console.error("Error saving config:", error);
    showStatus("Error saving configuration", true);
    return false;
  }
}

/**
 * Populate the form with configuration values
 */
function populateForm(config) {
  // Prefect URLs
  populateUrlsList(config.prefectUrls || DEFAULT_CONFIG.prefectUrls);
  
  // General settings
  document.getElementById("pollInterval").value = config.pollInterval || DEFAULT_CONFIG.pollInterval;
  document.getElementById("playSounds").checked = config.playSounds !== false;
  document.getElementById("showNotifications").checked = config.showNotifications !== false;
  
  // Debug settings
  document.getElementById("debug").checked = config.debug !== false;
  document.getElementById("verboseDebug").checked = config.verboseDebug === true;
  
  // State checkboxes
  const statesGrid = document.getElementById("statesGrid");
  statesGrid.innerHTML = "";
  
  ALL_STATES.forEach(state => {
    const stateItem = document.createElement("div");
    stateItem.className = "state-item";
    
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = `state_${state}`;
    checkbox.checked = config.enabledStates[state] !== false;
    
    const label = document.createElement("label");
    label.htmlFor = `state_${state}`;
    label.textContent = state;
    
    stateItem.appendChild(checkbox);
    stateItem.appendChild(label);
    statesGrid.appendChild(stateItem);
  });
}

/**
 * Populate the URLs list
 */
function populateUrlsList(urls) {
  const urlsList = document.getElementById("urlsList");
  urlsList.innerHTML = "";
  
  if (!urls || urls.length === 0) {
    urlsList.innerHTML = '<p style="color: #7f8c8d; font-size: 13px;">No URLs configured. Add a URL to start monitoring.</p>';
    return;
  }
  
  urls.forEach((url, index) => {
    const urlItem = document.createElement("div");
    urlItem.className = "url-item";
    
    const urlSpan = document.createElement("span");
    urlSpan.textContent = url;
    
    const removeBtn = document.createElement("button");
    removeBtn.textContent = "Remove";
    removeBtn.className = "btn-danger";
    removeBtn.addEventListener("click", () => {
      removeUrl(index);
    });
    
    urlItem.appendChild(urlSpan);
    urlItem.appendChild(removeBtn);
    urlsList.appendChild(urlItem);
  });
}

/**
 * Add a new URL
 */
function addUrl() {
  const input = document.getElementById("newUrlInput");
  const url = input.value.trim();
  
  if (!url) {
    showStatus("Please enter a URL", true);
    return;
  }
  
  // Validate URL format
  try {
    // Allow patterns like "https://prefect*/*" or full URLs
    if (!url.match(/^https?:\/\//) && !url.includes("*")) {
      showStatus("URL must start with http:// or https://", true);
      return;
    }
  } catch (e) {
    showStatus("Invalid URL format", true);
    return;
  }
  
  // Load current config and add URL
  loadConfig().then(config => {
    const urls = config.prefectUrls || [];
    if (urls.includes(url)) {
      showStatus("URL already exists", true);
      return;
    }
    
    urls.push(url);
    config.prefectUrls = urls;
    
    saveConfig(config).then(success => {
      if (success) {
        input.value = "";
        populateUrlsList(urls);
        showStatus("URL added successfully");
      }
    });
  });
}

/**
 * Remove a URL
 */
function removeUrl(index) {
  loadConfig().then(config => {
    const urls = config.prefectUrls || [];
    if (index >= 0 && index < urls.length) {
      urls.splice(index, 1);
      config.prefectUrls = urls;
      
      saveConfig(config).then(success => {
        if (success) {
          populateUrlsList(urls);
          showStatus("URL removed successfully");
        }
      });
    }
  });
}

/**
 * Get configuration from form
 */
function getFormConfig() {
  // Get current URLs from the list
  const urlsList = document.getElementById("urlsList");
  const urlItems = urlsList.querySelectorAll(".url-item span");
  const prefectUrls = Array.from(urlItems).map(item => item.textContent.trim()).filter(url => url);
  
  const config = {
    prefectUrls: prefectUrls.length > 0 ? prefectUrls : DEFAULT_CONFIG.prefectUrls,
    pollInterval: parseInt(document.getElementById("pollInterval").value, 10) || DEFAULT_CONFIG.pollInterval,
    playSounds: document.getElementById("playSounds").checked,
    showNotifications: document.getElementById("showNotifications").checked,
    debug: document.getElementById("debug").checked,
    verboseDebug: document.getElementById("verboseDebug").checked,
    enabledStates: {},
    // Note: stateToSound and terminalStates are NOT saved (kept in config.js only)
  };
  
  // Get enabled states from checkboxes
  ALL_STATES.forEach(state => {
    const checkbox = document.getElementById(`state_${state}`);
    config.enabledStates[state] = checkbox ? checkbox.checked : DEFAULT_CONFIG.enabledStates[state];
  });
  
  return config;
}

/**
 * Save button handler
 */
async function handleSave() {
  const saveBtn = document.getElementById("saveBtn");
  saveBtn.disabled = true;
  saveBtn.textContent = "Saving...";
  
  const config = getFormConfig();
  const success = await saveConfig(config);
  
  if (success) {
    showStatus("Settings saved successfully! Reload Prefect pages to apply changes.");
  }
  
  saveBtn.disabled = false;
  saveBtn.textContent = "Save Settings";
}

/**
 * Reset button handler
 */
async function handleReset() {
  if (!confirm("Are you sure you want to reset all settings to defaults?")) {
    return;
  }
  
  const resetBtn = document.getElementById("resetBtn");
  resetBtn.disabled = true;
  resetBtn.textContent = "Resetting...";
  
  const success = await saveConfig(DEFAULT_CONFIG);
  
  if (success) {
    populateForm(DEFAULT_CONFIG);
    showStatus("Settings reset to defaults!");
  }
  
  resetBtn.disabled = false;
  resetBtn.textContent = "Reset to Defaults";
}

/**
 * Check if a URL matches any of the configured patterns
 */
function urlMatchesPattern(url, patterns) {
  if (!patterns || patterns.length === 0) return false;
  
  return patterns.some(pattern => {
    if (pattern.includes("*")) {
      const regexPattern = pattern.replace(/\*/g, ".*");
      const regex = new RegExp("^" + regexPattern);
      return regex.test(url);
    }
    return url.startsWith(pattern);
  });
}

/**
 * Reload extension button handler
 */
function handleReload() {
  if (confirm("This will reload all Prefect tabs. Continue?")) {
    // Load config to get configured URLs
    loadConfig().then(config => {
      const urls = config.prefectUrls || ["https://prefect*/*"];
      
      // Reload all tabs that match configured Prefect URLs
      chrome.tabs.query({}, (tabs) => {
        let reloadedCount = 0;
        tabs.forEach(tab => {
          if (tab.url && urlMatchesPattern(tab.url, urls)) {
            chrome.tabs.reload(tab.id);
            reloadedCount++;
          }
        });
        if (reloadedCount > 0) {
          showStatus(`Reloaded ${reloadedCount} Prefect tab(s)!`);
        } else {
          showStatus("No Prefect tabs found to reload.");
        }
      });
    });
  }
}

/**
 * Initialize the options page
 */
async function init() {
  // Load and populate form
  const config = await loadConfig();
  populateForm(config);
  
  // Set up event listeners
  document.getElementById("saveBtn").addEventListener("click", handleSave);
  document.getElementById("resetBtn").addEventListener("click", handleReset);
  document.getElementById("reloadBtn").addEventListener("click", handleReload);
  document.getElementById("addUrlBtn").addEventListener("click", addUrl);
  
  // Allow Enter key to add URL
  document.getElementById("newUrlInput").addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      addUrl();
    }
  });
  
  // Validate poll interval
  document.getElementById("pollInterval").addEventListener("input", (e) => {
    const value = parseInt(e.target.value, 10);
    if (value < 1000) {
      e.target.setCustomValidity("Poll interval must be at least 1000ms");
    } else {
      e.target.setCustomValidity("");
    }
  });
}

// Initialize when DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}

