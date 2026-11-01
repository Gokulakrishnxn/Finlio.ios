import { LegalDocumentScreen } from '@/components/legal-document';
import { privacyPolicy } from '@/content/legal';

export default function PrivacyScreen() {
  return <LegalDocumentScreen document={privacyPolicy} />;
}
