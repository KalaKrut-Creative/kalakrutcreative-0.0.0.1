// Expanded list of forbidden terms including profanity and policy violations.
export const FORBIDDEN_TERMS = [
  // Policy-related terms (High-severity, low false-positive rate)
  'illicit', 'foul', 'hate', 'scam', 'violence', 'illegal', 'fraud', 'terror', 'nft_scam', 'rugpull', 'darkweb', 'xxx', 'nsfw',

  // High-severity profanities and slurs (Keep for now, but long-term solution should be more nuanced)
  'arse', 'bastard', 'cock', 'cunt', 'dick', 'dike', 'fag', 'faggot', 'fuck', 'fucker', 'jizz', 'motherfucker', 'nigger', 'pussy', 'slut', 'twat', 'wanker', 'whore'

  // Removed common/mild profanities that cause false positives:
  // 'asshole', 'bitch', 'bollocks', 'bullshit', 'damn', 'goddamn', 'hell', 'piss', 'shit'
];

/**
 * Checks text content for forbidden terms using whole word matching to avoid false positives.
 * For example, it will flag 'ass' but not 'bass' or 'classic'.
 * Returns true if a violation is found.
 */
export const checkContentForViolation = (text: string): boolean => {
  if (!text) return false;
  
  // Create a regex pattern that matches any of the forbidden terms as whole words.
  // The \b is a word boundary assertion.
  // The 'i' flag makes the search case-insensitive.
  const pattern = new RegExp(`\\b(${FORBIDDEN_TERMS.join('|')})\\b`, 'i');
  
  return pattern.test(text);
};

export const MODERATION_WARNING_TEXT =
  'Zero Tolerance Policy: Content is monitored by AI. Use of illicit, foul, or hateful language/content (text, audio, video, NFT) will result in an IMMEDIATE ACCOUNT BLOCK subject to appeal.';
