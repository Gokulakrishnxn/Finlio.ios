// Terms of Use and Privacy Policy text, kept as data so the in-app screens
// and a future public web page (needed for App Store review) share one source.
// Update EFFECTIVE_DATE whenever the wording changes.
import type { IconName } from '@/components/icon';
import { formatMoney } from '@/lib/format';
import { PRO_PRICE_INR, TRIAL_DAYS } from '@/lib/subscription';

export const DEVELOPER_EMAIL = 'Gokulakrishnxn@gmail.com';
export const EFFECTIVE_DATE = '1 November 2026';

const price = formatMoney(PRO_PRICE_INR, 'INR').replace(/\.00$/, '');

export type LegalSection = {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
};

export type LegalDocument = {
  title: string;
  summary: { icon: IconName; text: string }[];
  sections: LegalSection[];
};

export const privacyPolicy: LegalDocument = {
  title: 'Privacy Policy',
  summary: [
    {
      icon: { ios: 'iphone', android: 'smartphone' },
      text: 'Your expenses, messages and profile stay on your device.',
    },
    {
      icon: { ios: 'icloud.slash', android: 'cloud_off' },
      text: 'Finlio has no servers and never uploads your data.',
    },
    {
      icon: { ios: 'eye.slash.fill', android: 'visibility_off' },
      text: 'No ads, no tracking and no selling of data, ever.',
    },
  ],
  sections: [
    {
      heading: 'Who we are',
      paragraphs: [
        `Finlio is a personal finance app built by an independent developer, Gokulakrishnan (“we”, “us”). This policy explains what information Finlio handles and how. Questions can be sent to ${DEVELOPER_EMAIL}.`,
      ],
    },
    {
      heading: 'Information stored on your device',
      paragraphs: ['Finlio stores the following only in the app’s storage on your phone:'],
      bullets: [
        'Expenses you add or import: amount, category, payee, date, notes, and the bank reference number used to avoid duplicates.',
        'Your profile: the name, optional email address and optional photo you enter.',
        'Your settings, logging streak, and the categories Finlio has learned from your corrections.',
        'Your Finlio Pro trial and subscription status.',
        'Split bills: the bill name, the people you add (their name and, if you picked them from contacts, a phone number), expenses, and when you last shared an invite.',
      ],
    },
    {
      heading: 'Bank messages and SMS',
      paragraphs: [
        'iOS does not let apps read your text messages. Finlio only sees a message when you paste it, share it, or send it through a Shortcuts automation you set up yourself.',
        'Finlio reads the message on your device to find the amount, payee, account’s last digits, date and reference number. It ignores one-time passwords and offers. The message text is not stored once the expense is saved.',
      ],
    },
    {
      heading: 'Gmail',
      paragraphs: [
        'If you choose to connect Gmail, Finlio asks Google for read-only access (the gmail.readonly scope) through Google Sign-In. Finlio searches only for bank and UPI transaction alerts, reads them on your device, and turns them into expenses you review before saving.',
        'Finlio never sends, deletes or changes emails, never stores email contents beyond the expenses you save, and never transfers Gmail data to us or anyone else. Your Google sign-in is kept by Google’s own software in your device’s secure storage.',
        'Finlio’s use and transfer of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.',
        'You can disconnect at any time in Finlio (Import → Disconnect Gmail), which also revokes Finlio’s access with Google, or from your Google Account’s security settings.',
      ],
    },
    {
      heading: 'Photos',
      paragraphs: [
        'If you add a profile photo, Finlio opens the system photo picker and saves only the photo you choose, inside the app. Finlio cannot see the rest of your library.',
      ],
    },
    {
      heading: 'Contacts',
      paragraphs: [
        'If you add someone to a split bill from your contacts, Finlio asks for access and reads the name and phone number of contacts you allow. It saves those on your phone with the bill.',
        'Finlio does not change your contacts, upload your address book, or message anyone by itself. An invite is a note you send with the share sheet, in whichever app you choose.',
      ],
    },
    {
      heading: 'Payments',
      paragraphs: [
        'Finlio Pro is purchased through the Apple App Store or Google Play. They process your payment under their own privacy policies; Finlio never receives your card or bank details and only learns whether your subscription is active.',
      ],
    },
    {
      heading: 'What we do not do',
      bullets: [
        'We do not run servers that receive your financial data.',
        'We do not use analytics, advertising or tracking SDKs.',
        'We do not sell, rent or share your personal data.',
        'We do not use your data to train AI models.',
      ],
    },
    {
      heading: 'Your choices and rights',
      paragraphs: [
        'You can view, edit and delete your expenses and profile in the app at any time. Deleting Finlio from your device permanently removes all data it stored. Because we hold no copy of your data, we cannot recover it after deletion.',
        'Under India’s Digital Personal Data Protection Act, 2023 and similar laws, you may ask us about your personal data or raise a concern by emailing us. We will reply within 30 days.',
      ],
    },
    {
      heading: 'Children',
      paragraphs: [
        'Finlio is intended for people aged 18 and over, or the age of majority where you live. We do not knowingly handle data of children.',
      ],
    },
    {
      heading: 'Changes to this policy',
      paragraphs: [
        'If we change this policy, we will update the effective date and, for significant changes, tell you in the app before they apply.',
      ],
    },
  ],
};

export const termsOfUse: LegalDocument = {
  title: 'Terms of Use',
  summary: [
    {
      icon: { ios: 'chart.pie.fill', android: 'analytics' },
      text: 'Finlio helps you track spending. It is not financial advice.',
    },
    {
      icon: { ios: 'crown.fill', android: 'workspace_premium' },
      text: `Pro is free for ${TRIAL_DAYS} days, then ${price}/month. Cancel anytime.`,
    },
    {
      icon: { ios: 'checkmark.shield.fill', android: 'verified_user' },
      text: 'Check imported expenses; automatic reading can make mistakes.',
    },
  ],
  sections: [
    {
      heading: 'Agreement',
      paragraphs: [
        'By downloading or using Finlio, you agree to these Terms of Use and to our Privacy Policy. If you do not agree, please do not use the app. Finlio is provided by Gokulakrishnan, an independent developer.',
      ],
    },
    {
      heading: 'Who can use Finlio',
      paragraphs: [
        'You must be 18 or older, or the age of majority where you live, and able to enter into a binding agreement.',
      ],
    },
    {
      heading: 'What Finlio does',
      paragraphs: [
        'Finlio lets you record expenses, import them from bank messages and emails, split a bill with people you add, and see where your money goes. Finlio is a personal record-keeping tool. It is not a bank, does not move money, and does not provide financial, investment, tax or legal advice. Talk to a qualified professional before making financial decisions.',
      ],
    },
    {
      heading: 'Imported transactions',
      paragraphs: [
        'Finlio reads bank alerts automatically, and banks change their message formats. Amounts, payees, dates or categories may occasionally be read incorrectly. Please review imported expenses; your bank statement is the authoritative record.',
      ],
    },
    {
      heading: 'Finlio Pro subscription',
      bullets: [
        `New subscribers get a ${TRIAL_DAYS}-day free trial. After the trial, Finlio Pro costs ${price} per month, or the price shown in the store at purchase, including applicable taxes.`,
        'Payment is charged to your Apple Account or Google Play account when the trial ends or, without a trial, when you confirm the purchase.',
        'The subscription renews automatically each month unless you cancel at least 24 hours before the end of the current period.',
        'You can manage or cancel in your App Store or Google Play account settings. Cancelling stops future renewals; access continues until the end of the period you paid for.',
        'Refunds are handled by Apple or Google under their policies.',
        'If we change the price, the store will notify you in advance, and you can cancel before the new price applies.',
      ],
    },
    {
      heading: 'Your responsibilities',
      bullets: [
        'Use Finlio only for your own lawful, personal purposes.',
        'Connect only email accounts and import only messages you are entitled to access.',
        'Keep your device secure; anyone with access to your unlocked phone can see your data in Finlio.',
        'Do not copy, reverse engineer, resell or misuse the app.',
      ],
    },
    {
      heading: 'Third-party services',
      paragraphs: [
        'Some features rely on Apple, Google (including Gmail and Google Sign-In) and your bank’s messages. Their terms apply to your use of those services, and we are not responsible for their availability or changes.',
      ],
    },
    {
      heading: 'Your data',
      paragraphs: [
        'Your data stays on your device and belongs to you. You are responsible for keeping your own backups, for example through your device’s backup. See the Privacy Policy for details.',
      ],
    },
    {
      heading: 'Disclaimer and liability',
      paragraphs: [
        'Finlio is provided “as is” without warranties of any kind. To the extent permitted by law, we are not liable for indirect or consequential losses, or for decisions made based on information in the app. Our total liability for any claim is limited to the amount you paid for Finlio Pro in the 12 months before the claim. Nothing in these terms limits rights you have under applicable consumer protection law.',
      ],
    },
    {
      heading: 'Ending use',
      paragraphs: [
        'You can stop using Finlio at any time by deleting the app and cancelling any subscription. We may suspend or end access if these terms are seriously breached.',
      ],
    },
    {
      heading: 'Changes and governing law',
      paragraphs: [
        'We may update these terms; we will change the effective date and tell you in the app about significant changes. Continuing to use Finlio after that means you accept the updated terms.',
        'These terms are governed by the laws of India, and courts in India have jurisdiction, without affecting any mandatory rights you have where you live.',
      ],
    },
  ],
};
