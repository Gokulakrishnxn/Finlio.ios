import type { Category } from '@/data/mock';

import type { ParsedTransaction } from './parse';

/** Merchant → category corrections the user has made; checked before the rules. */
export type LearnedCategories = Record<string, Category>;

export type Categorized = {
  category: Category;
  /** learned: the user picked it before; rule: a known merchant; guess: fallback. */
  basis: 'learned' | 'rule' | 'guess';
};

/** Stable key for a merchant, so "SWIGGY" and "Swiggy" learn together. */
export const merchantKey = (merchant: string) => merchant.toLowerCase().replace(/[^a-z0-9]/g, '');

// Checked in order; the first match wins, so more specific brands come first.
const RULES: [RegExp, Category][] = [
  [/amazon ?prime|prime ?video|netflix|hotstar|disney|spotify|youtube|bookmyshow|\bpvr\b|inox|sony ?liv|zee5|jio ?cinema|apple\.com|steam|playstation|gaana|audible/, 'entertainment'],
  [/swiggy|zomato|eatsure|domino|pizza|kfc|mcdonald|burger|starbucks|\bcafe\b|cafe coffee|restaurant|haldiram|barbeque|chaayos|biryani|subway|dunkin|faasos|behrouz/, 'dining'],
  [/bigbasket|blinkit|zepto|grofers|dmart|reliance fresh|reliance smart|more retail|jiomart|instamart|natures? basket|spencer|supermarket|kirana|country delight|milkbasket|dunzo|grocer/, 'groceries'],
  [/apollo|pharmeasy|\b1mg\b|netmeds|medplus|hospital|clinic|pharmacy|medical|diagnostic|\blab(s)?\b|practo|cult ?fit|healthify/, 'health'],
  [/uber|\bola\b|rapido|irctc|redbus|\bmetro\b|fastag|indian oil|iocl|hpcl|bpcl|petrol|fuel|\bshell\b|indigo|air ?india|vistara|akasa|spicejet|makemytrip|yatra|ixigo|cleartrip|namma yatri|blusmart/, 'transport'],
  [/airtel|\bjio\b|vodafone|\bvi\b|bsnl|act fibernet|fibernet|broadband|electricity|bescom|tneb|tangedco|msedcl|adani|tata power|torrent power|water|piped gas|indane|bharat ?gas|hp ?gas|recharge|\bdth\b|tata play|billdesk|bill ?pay/, 'utilities'],
  [/amazon|flipkart|myntra|ajio|meesho|nykaa|tata ?cliq|croma|reliance digital|decathlon|ikea|lenskart|snapdeal|firstcry|pepperfry|urban ?company|westside|zudio|h&m|uniqlo|apple store/, 'shopping'],
  [/\brent\b|nobroker|housing\.com|maintenance|society|nestaway|stanza/, 'housing'],
  [/income ?tax|\bgst\b|\btds\b|advance tax|\btax\b/, 'taxes'],
];

// UPI handles apps give to people. Merchants mostly sit on bank handles
// like @axisbank or @hdfcbank, so those aren't treated as personal.
const PERSONAL_HANDLES = /^[a-z][a-z.\-_]*\d{0,4}@(ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|apl|paytm|upi|naviaxis|freecharge|jupiteraxis|fam|slice)$/i;

export function categorize(tx: ParsedTransaction, learned: LearnedCategories = {}): Categorized {
  const known = learned[merchantKey(tx.merchant)];
  if (known) return { category: known, basis: 'learned' };

  const haystack = `${tx.merchant} ${tx.payee ?? ''}`.toLowerCase();
  for (const [pattern, category] of RULES) {
    if (pattern.test(haystack)) return { category, basis: 'rule' };
  }

  if (tx.channel === 'atm') return { category: 'other', basis: 'rule' };
  // Money sent to a person's UPI ID ("rahul.sharma@okaxis") is a transfer.
  if (tx.payee && PERSONAL_HANDLES.test(tx.payee.trim())) return { category: 'transfers', basis: 'guess' };
  return { category: 'other', basis: 'guess' };
}
