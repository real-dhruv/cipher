// Clicking the toolbar icon opens the Cipher side panel. Nothing else runs here.
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
