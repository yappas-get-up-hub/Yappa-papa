import { createFileRoute } from "@tanstack/react-router";

import { LegalPage } from "@/components/legal-page";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — Yappas" },
      {
        name: "description",
        content: "How Yappas collects, uses, and protects your information.",
      },
      { property: "og:title", content: "Privacy Policy — Yappas" },
      {
        property: "og:description",
        content: "How Yappas collects, uses, and protects your information.",
      },
      { property: "og:type", content: "website" },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="November 16, 2026">
      <p>
        Yappas (“we”, “us”) is a dining journal for friends. This policy explains what information we
        collect when you use the Yappas website and app, how we use it, and the choices you have.
      </p>

      <section className="space-y-2">
        <h2>Information we collect</h2>
        <ul>
          <li>
            <span className="text-foreground">Account details.</span> When you sign in with Google,
            we receive your name, email address, and profile photo from Google.
          </li>
          <li>
            <span className="text-foreground">Profile content.</span> Information you add to your
            profile, such as a display name or personal details you choose to share.
          </li>
          <li>
            <span className="text-foreground">Activity on Yappas.</span> Check-ins, reviews, photos,
            saved places, friend connections, and reactions you post or receive.
          </li>
          <li>
            <span className="text-foreground">Usage data.</span> Basic technical information such as
            device or browser type, pages viewed, and approximate location derived from IP address,
            used to keep the service reliable and secure.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>How we use information</h2>
        <ul>
          <li>Provide and improve the Yappas product experience.</li>
          <li>Show your activity to friends you connect with on Yappas.</li>
          <li>Authenticate your account and protect against abuse.</li>
          <li>Communicate about product updates or important account notices when needed.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>Sharing</h2>
        <p>
          We do not sell your personal information. Content you post (check-ins, reviews, photos, and
          similar) may be visible to friends or other users according to how the product works.
          Service providers that help us run Yappas (for example authentication, hosting, analytics,
          or maps) may process data on our behalf under appropriate agreements.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Data retention</h2>
        <p>
          We keep account and activity data while your account is active and as needed to operate
          Yappas. You may request deletion of your account and associated personal data by contacting
          us; some records may remain where required for security, legal, or operational reasons.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Your choices</h2>
        <ul>
          <li>Update profile information in the app when available.</li>
          <li>Disconnect Google access from your Google account settings.</li>
          <li>Contact us to request access, correction, or deletion of personal data we hold.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>Children</h2>
        <p>
          Yappas is not directed to children under 13, and we do not knowingly collect personal
          information from children under 13.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Changes</h2>
        <p>
          We may update this policy from time to time. We will post the revised version on this page
          and update the “Last updated” date.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Contact</h2>
        <p>
          Questions about privacy? Reach us at{" "}
          <a className="text-foreground underline underline-offset-2" href="mailto:hello@yappas.com">
            hello@yappas.com
          </a>
          .
        </p>
      </section>
    </LegalPage>
  );
}
