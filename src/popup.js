const status = document.getElementById("status");

document.getElementById("open").addEventListener("click", () => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs && tabs[0];
    if (!tab || !tab.id) {
      status.textContent = "No active tab found.";
      return;
    }
    chrome.tabs.sendMessage(tab.id, { type: "n2p:open" }, (response) => {
      if (chrome.runtime.lastError || !response || !response.ok) {
        status.textContent = "Open notebooklm.google.com first.";
        return;
      }
      window.close();
    });
  });
});
