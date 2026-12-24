/**
 * Goes in the page head. Chrome can offer to install the app before React has started, so this keeps the offer for useInstall.
 * In a file of its own because server pages need the text itself.
 */
export const catchInstall = "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.acInstall=e;window.dispatchEvent(new Event('ac-install'))})";
