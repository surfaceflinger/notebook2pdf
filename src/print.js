const KEY = "n2p.pending";
const storageKey = decodeURIComponent(location.hash.slice(1)) || KEY;
const doc = document.getElementById("doc");
const status = document.getElementById("status");
const printButton = document.getElementById("print");

function fail(message) {
  doc.replaceChildren();
  const paragraph = document.createElement("p");
  paragraph.className = "error";
  paragraph.textContent = message;
  doc.append(paragraph);
  status.textContent = "";
  printButton.disabled = true;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForAssets() {
  if (document.fonts && document.fonts.ready) {
    await Promise.race([document.fonts.ready, delay(2500)]);
  }
  const pending = [...document.images].filter((image) => !image.complete);
  const loaded = pending.map(
    (image) =>
      new Promise((resolve) => {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", resolve, { once: true });
      }),
  );
  await Promise.race([Promise.all(loaded), delay(2500)]);
}

printButton.addEventListener("click", () => window.print());

chrome.storage.local.get([storageKey], (result) => {
  const item = result && result[storageKey];
  if (item) chrome.storage.local.remove(storageKey);

  if (!item || !item.html) {
    fail("Nothing to print. Go back to NotebookLM and click Export PDF again.");
    return;
  }

  document.title = item.title || "NotebookLM export";
  const parsed = new DOMParser().parseFromString(item.html, "text/html");
  doc.replaceChildren(...parsed.body.childNodes);
  status.textContent = "Choose “Save as PDF” in the print dialog.";

  waitForAssets().then(() => {
    setTimeout(() => window.print(), 200);
  });
});
