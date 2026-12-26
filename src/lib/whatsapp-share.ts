export const WHATSAPP_SEND_URL = "https://wa.me/";
const DISCLAIMER = "Planning estimate, not advice.";

export interface ShareMessageParts {
  /** Calculator name, or the comparison's instance names. */
  title: string;
  /** The result in words, as the page states it. */
  answer: string;
  /** The link that reopens the same inputs. */
  url: string;
}

export function buildShareMessage({ title, answer, url }: ShareMessageParts): string {
  const result = answer.replace(/\s+/g, " ").trim();
  return [`${title}: ${result}`, DISCLAIMER, "Open the same numbers and change them yourself:", url].join("\n");
}

/** A plain wa.me link: the visitor picks the contact in WhatsApp; nothing is sent from the site. */
export function whatsappShareUrl(parts: ShareMessageParts): string {
  return `${WHATSAPP_SEND_URL}?text=${encodeURIComponent(buildShareMessage(parts))}`;
}
