// Saves the account export (GET /me/export) as a file on this device.

const REVOKE_DELAY_MS = 10_000; // a revoke right after click() can cancel the download

const pad = (n) => String(n).padStart(2, "0");

// The API's name from Content-Disposition, quoted or not (Express quotes only when needed);
// else the same pattern with today's local date.
export function exportFileName(disposition, today = new Date()) {
  const match = disposition?.match(/filename=(?:"([^"]+)"|([^\s;"]+))/);
  const named = match?.[1] ?? match?.[2];
  if (named) {
    return named;
  }
  const day = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  return `household-cleaning-export-${day}.json`;
}

// result: saved | cancelled (the member closed the share sheet) | tap (the sheet needs a new tap:
// the user activation was spent on the download; `file` is kept for it). Other errors reject.
export async function shareFile(file) {
  try {
    await navigator.share({ files: [file] });
    return { result: "saved" };
  } catch (error) {
    if (error?.name === "AbortError") {
      return { result: "cancelled" };
    }
    if (error?.name === "NotAllowedError") {
      return { result: "tap", file };
    }
    throw error;
  }
}

// The iOS home-screen app ignores <a download> (WebKit 275288): the share sheet instead (R3).
export async function saveExport(blob, name) {
  if (navigator.standalone === true) {
    const file = new File([blob], name, { type: "application/json" });
    if (navigator.canShare?.({ files: [file] })) {
      return shareFile(file);
    }
  }
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), {
    href: url,
    download: name,
  });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
  return { result: "saved" };
}
