/** Older actions return a bilingual message; newer actions may already localize it. */
export function terminalMessage(message: string, german: boolean) {
  const separator = message.indexOf(" / ");
  if (separator === -1) return message;
  return german ? message.slice(0, separator) : message.slice(separator + 3);
}
