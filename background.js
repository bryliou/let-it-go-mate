// Closes the tab when the overlay's "Close the tab" button is clicked.
// chrome.tabs.remove needs no extra permission.
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message === "close-tab" && sender.tab) {
    chrome.tabs.remove(sender.tab.id);
  }
});
