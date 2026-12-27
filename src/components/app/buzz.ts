/** A short buzz under the finger. iPhones don't allow it in web apps; a store version of the app only has to change this file. */
export const buzz = (ms = 10) => void navigator.vibrate?.(ms);
