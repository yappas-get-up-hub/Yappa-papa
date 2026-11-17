import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/legal-page";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — Yappas" },
      {
        name: "description",
        content: "The terms that govern your use of Yappas.",
      },
      { property: "og:title", content: "Terms of Service — Yappas" },
      {
        property: "og:description",
        content: "The terms that govern your use of Yappas.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="November 16, 2026">
      <p>
        These Terms of Service (“Terms”) govern your access to and use of Yappas, a dining journal
        for friends. By creating an account or using Yappas, you agree to these Terms.
      </p>

      <section className="space-y-2">
        <h2>Using Yappas</h2>
        <p>
          You must be able to form a binding contract to use Yappas. You agree to use the service
          only for lawful purposes and in a way that respects other people in your circle and on the
          platform.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Accounts</h2>
        <p>
          Yappas uses Google sign-in. You are responsible for activity under your account and for
          keeping access to your Google account secure. You may not impersonate others or create
          accounts for deceptive purposes.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Your content</h2>
        <p>
          You keep ownership of the check-ins, reviews, photos, and other content you submit. By
          posting, you give Yappas a worldwide, non-exclusive license to host, display, and
          distribute that content as needed to operate and improve the service. You are responsible
          for the content you share and for having the rights to share it.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Acceptable use</h2>
        <ul>
          <li>Do not harass, threaten, or abuse other users.</li>
          <li>Do not post illegal, hateful, or sexually exploitative content.</li>
          <li>Do not attempt to scrape, disrupt, or reverse engineer the service.</li>
          <li>Do not use Yappas to spam or mislead others about places or experiences.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>Our service</h2>
        <p>
          Yappas is provided on an “as is” and “as available” basis. Features may change, and we may
          suspend or discontinue parts of the service. We are not responsible for third-party
          restaurants, maps, or services linked from Yappas.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Termination</h2>
        <p>
          You may stop using Yappas at any time. We may suspend or terminate access if you violate
          these Terms or if we need to protect the service or other users.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Disclaimers and limitation of liability</h2>
        <p>
          To the fullest extent permitted by law, Yappas and its operators are not liable for
          indirect, incidental, special, consequential, or punitive damages, or for any loss of
          data, profits, or goodwill arising from your use of the service. Our total liability for
          any claim related to Yappas will not exceed the greater of one hundred U.S. dollars
          (US$100) or the amount you paid us (if any) in the twelve months before the claim.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Changes</h2>
        <p>
          We may update these Terms from time to time. Continued use of Yappas after changes are
          posted means you accept the updated Terms. The “Last updated” date at the top of this page
          will change when we revise them.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Contact</h2>
        <p>
          Questions about these Terms? Reach us at{" "}
          <a className="text-foreground underline underline-offset-2" href="mailto:hello@yappas.com">
            hello@yappas.com
          </a>
          .
        </p>
      </section>
    </LegalPage>
  );
}
