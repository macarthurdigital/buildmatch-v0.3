
import Link from "next/link";

export default function Privacy() {
  return (
    <main className="min-h-screen bg-background">
      <div className="pt-24 pb-16">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto prose prose-neutral dark:prose-invert">
            <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-8">
              Privacy Policy
            </h1>
            <p className="text-muted-foreground mb-6">
              Last updated: January 2026
            </p>

            <h2 className="text-2xl font-semibold text-foreground mt-8 mb-4">
              1. Introduction
            </h2>
            <p className="text-muted-foreground mb-4">
              BuildMatch ("we", "our", or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our platform.
            </p>
            <p className="text-muted-foreground mb-4">
              We are committed to handling personal information in accordance with the Australian Privacy Principles under the Privacy Act 1988 (Cth). This Policy is available on our website and app.
            </p>

            <h2 className="text-2xl font-semibold text-foreground mt-8 mb-4">
              2. Information We Collect
            </h2>
            <p className="text-muted-foreground mb-4">
              We only collect information reasonably necessary to provide the Platform services, verify users, facilitate transactions, and comply with law. We collect information you provide directly to us, including:
            </p>
            <ul className="list-disc pl-6 text-muted-foreground mb-4 space-y-2">
              <li>Name, email address, phone number, and business details</li>
              <li>ABN, licenses, and insurance information for verification</li>
              <li>Profile information including trade skills and service areas</li>
              <li>Job postings, bids, and communication between users</li>
              <li>Payment information processed through secure third-party providers</li>
            </ul>
            <p className="text-muted-foreground mb-4">
              We notify you of collection at or before the time we collect your personal information (e.g., via signup forms or in-app notices).
            </p>
            <p className="text-muted-foreground mb-4">
              We may also collect information automatically through cookies and similar technologies as described in our{" "}
            <Link href="/cookies" className="text-accent underline-offset-4 hover:underline">
              Cookie Policy
            </Link>.
            </p>

            <h2 className="text-2xl font-semibold text-foreground mt-8 mb-4">
              3. How We Use Your Information
            </h2>
            <p className="text-muted-foreground mb-4">
              We use the information we collect to:
            </p>
            <p className="text-muted-foreground mb-4">
              We only use or disclose your information for the primary purpose of providing the Platform, or for a related secondary purpose you would reasonably expect.
            </p>
            <ul className="list-disc pl-6 text-muted-foreground mb-4 space-y-2">
              <li>Provide, maintain, and improve our services</li>
              <li>Match builders with suitable subcontractors</li>
              <li>Verify user credentials and maintain platform integrity</li>
              <li>Process transactions and send related information</li>
              <li>Send notifications about jobs, bids, and platform updates</li>
              <li>Respond to your comments, questions, and requests</li>
            </ul>

            <h2 className="text-2xl font-semibold text-foreground mt-8 mb-4">
              4. Information Sharing
            </h2>
            <p className="text-muted-foreground mb-4">
              We may share your information as necessary for the platform to function (for example, sharing relevant profile and job-related information with other users when you post a job, submit a bid, accept a bid, or arrange a site visit). We do not sell your personal information.
            </p>

            <h3 className="text-xl font-semibold text-foreground mt-6 mb-3">
              4.1 Service providers, legal obligations, and reporting
            </h3>
            <p className="text-muted-foreground mb-4">
              We may share information with trusted service providers who help us operate the platform (for example: hosting, analytics, customer support tools, email/SMS delivery, payment processing, fraud prevention, and identity/verification services). These providers are permitted to process personal information only for the purposes we specify and must protect it.
            </p>
            <p className="text-muted-foreground mb-4">
              We may disclose information where required or authorised by law, to respond to lawful requests, or to protect the rights, safety, and integrity of our users and the platform.
            </p>
            <p className="text-muted-foreground mb-4">
              We may use and share aggregated, de-identified, or anonymised information (where reasonable) for reporting, insights, and improving our services.
            </p>

            <h3 className="text-xl font-semibold text-foreground mt-6 mb-3">
              4.2 Cross-border disclosures
            </h3>
            <p className="text-muted-foreground mb-4">
              Some of our service providers may store or process information outside Australia. Where this occurs, we take reasonable steps to ensure your information is handled in a manner consistent with Australian privacy requirements.
            </p>

            <h2 className="text-2xl font-semibold text-foreground mt-8 mb-4">
              5. Data Retention
            </h2>
            <p className="text-muted-foreground mb-4">
              We retain personal information only for as long as reasonably necessary to provide the platform, comply with legal and regulatory obligations, resolve disputes, enforce our agreements, and maintain security and integrity. Retention periods vary depending on the type of information and why we hold it.
            </p>
            <p className="text-muted-foreground mb-4">
              When information is no longer required, we take reasonable steps to delete, de-identify, or securely destroy it.
            </p>

            <h2 className="text-2xl font-semibold text-foreground mt-8 mb-4">
              6. Data Security and Breach Response
            </h2>
            <p className="text-muted-foreground mb-4">
              We implement reasonable technical and organisational measures to protect personal information against unauthorised access, alteration, disclosure, or destruction.
            </p>
            <p className="text-muted-foreground mb-4">
              We take reasonable steps to ensure personal information is accurate, up-to-date, and protected from misuse, interference, loss, unauthorised access, modification, or disclosure.
            </p>
            <p className="text-muted-foreground mb-4">
              If a data breach occurs that is likely to result in serious harm, we will assess and respond in line with our obligations under Australian privacy law, including notifying affected individuals and relevant authorities where required.
            </p>

            <h2 className="text-2xl font-semibold text-foreground mt-8 mb-4">
              7. Marketing and Your Choices
            </h2>
            <p className="text-muted-foreground mb-4">
              We only send marketing with your consent or where permitted by law. You can opt out of marketing communications at any time by using the unsubscribe link in our messages or by contacting us. We may still send service-related communications (for example, account, security, or transaction notices).
            </p>

            <h2 className="text-2xl font-semibold text-foreground mt-8 mb-4">
              8. Your Rights
            </h2>
            <p className="text-muted-foreground mb-4">
              Under Australian privacy law, you have the right to access, correct, or delete your personal information. We will respond to access or correction requests within 30 days (or as required by law). Contact us at contact@buildmatch.au to exercise these rights.
            </p>

            <h2 className="text-2xl font-semibold text-foreground mt-8 mb-4">
              9. Age and Eligibility
            </h2>
            <p className="text-muted-foreground mb-4">
              The platform is intended for individuals aged 18 years or older. We do not knowingly collect personal information from anyone under 18.
            </p>

            <h2 className="text-2xl font-semibold text-foreground mt-8 mb-4">
              10. Complaints
            </h2>
            <p className="text-muted-foreground mb-4">
              If you believe we have breached Australian privacy law or mishandled your personal information, you may lodge a complaint by contacting us at contact@buildmatch.au.
            </p>
            <p className="text-muted-foreground mb-4">
              We will acknowledge your complaint and aim to respond within a reasonable period.
            </p>
            <p className="text-muted-foreground mb-4">
              If you are not satisfied with our response, you may contact the Office of the Australian Information Commissioner (OAIC).
            </p>

            <h2 className="text-2xl font-semibold text-foreground mt-8 mb-4">
              11. Changes to This Policy
            </h2>
            <p className="text-muted-foreground mb-4">
              We may update this Privacy Policy from time to time. The updated version will be published on this page with a revised "Last updated" date.
            </p>

            <h2 className="text-2xl font-semibold text-foreground mt-8 mb-4">
              12. Contact Us
            </h2>
            <p className="text-muted-foreground mb-4">
              If you have questions about this Privacy Policy, please contact us at:
            </p>
            <p className="text-muted-foreground">
              Email: contact@buildmatch.au
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
