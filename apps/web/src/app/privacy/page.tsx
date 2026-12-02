import type { Metadata } from "next";
import { ProsePage } from "@/components/prose-page";

export const metadata: Metadata = {
  title: "Privacy · PixelToCode",
  description: "What happens to your screenshot and what PixelToCode keeps.",
};

export default function PrivacyPage() {
  return (
    <ProsePage
      title="Privacy"
      lead="PixelToCode keeps as little as it can: no account, no stored screenshots, no stored code."
    >
      <section>
        <h2 id="screenshots">Your screenshot</h2>
        <p>
          When you generate, the screenshot and your settings are sent to the server, which passes
          them to the model provider to write the component. The server does not save the image or
          the generated code, and its logs record only the outcome, timings and usage, never the
          image or the code.
        </p>
        <p>The model provider handles the request under its own terms.</p>
      </section>
      <section>
        <h2 id="limits">Usage limits</h2>
        <p>
          To apply the daily limit, the server counts runs per visitor using a salted hash of the IP
          address. The address itself is not stored.
        </p>
      </section>
      <section>
        <h2 id="browser">In your browser</h2>
        <p>
          The current screenshot, result and edits stay in this tab&apos;s session storage, so a
          reload keeps them; closing the tab clears them. The theme and panel sizes are saved in
          local storage. There are no accounts and no tracking cookies.
        </p>
      </section>
    </ProsePage>
  );
}
