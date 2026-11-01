import { LegalDocumentScreen } from '@/components/legal-document';
import { termsOfUse } from '@/content/legal';

export default function TermsScreen() {
  return <LegalDocumentScreen document={termsOfUse} />;
}
