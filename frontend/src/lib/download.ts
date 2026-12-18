/** Saves a file from memory under `filename`, as if the user had clicked a download link. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // The browser has read the address by now; the file itself would otherwise stay in memory.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
