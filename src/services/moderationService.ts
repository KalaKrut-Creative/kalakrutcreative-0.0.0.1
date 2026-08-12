// Expanded list of forbidden terms including profanity and policy violations.
export const FORBIDDEN_TERMS = [
  // Policy-related terms
  'illicit', 'foul', 'hate', 'scam', 'violence', 'illegal', 'fraud', 'terror', 'nft_scam', 'rugpull', 'darkweb', 'xxx', 'nsfw',

  // Common Profanities / Cuss words (comprehensive list)
  'arse', 'asshole', 'bastard', 'bitch', 'bollocks', 'bullshit', 'cock', 'cunt', 'damn', 'dick', 'dike', 'fag', 'faggot', 'fuck', 'fucker', 'goddamn', 'hell', 'jizz', 'motherfucker', 'nigger', 'piss', 'pussy', 'shit', 'slut', 'twat', 'wanker', 'whore'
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
