import { Link } from "react-router-dom";
import { Brand, Title } from "../components/SharedControls";

const privacySections = [
  ["What we use", "PrintShare uses your account details, document name, encrypted file and print instructions to authorize and deliver your job."],
  ["What the shop sees", "The shop sees job details and, if you allow it, a watermarked first page. The paired workstation receives printable data. Shop staff can see printed pages."],
  ["When access ends", "Temporary uploads and their keys are scheduled for deletion after access ends and open deliveries are resolved. Check the deletion receipt on the personal overview. Printer queues and backups can have separate retention periods."],
  ["Your choices", "You can revoke access before release. Security and delivery records may remain for investigations."],
];
const termsSections = [
  ["Share responsibly", "Only upload documents you have permission to print. Keep your code private and check the shop, printer and copy count before approving."],
  ["Operating a shop", "Use a paired workstation only for authorized jobs. Protect the queue, collect pages promptly and hand them only to the customer. Do not retain or redistribute documents."],
  ["Uncertain delivery", "Sent to printer means the queue accepted the job. If output is missing, check with the shop before requesting another copy. An administrator may need to review delivery."],
];

export default function Legal({ privacy }) {
  return (
    <main className="mx-auto max-w-3xl px-5 py-10 stack">
      <Brand />
      <article className="panel stack">
        <Title title={privacy ? "Privacy notice" : "Terms of use"} detail="Draft for review · Not yet final" />
        {(privacy ? privacySections : termsSections).map(([heading, text]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <p className="mt-2 text-slate-600">{text}</p>
          </section>
        ))}
        <div className="line between">
          <Link to="/">Return to PrintShare</Link>
          <Link to={privacy ? "/terms" : "/privacy"}>{privacy ? "Terms of use" : "Privacy notice"}</Link>
        </div>
      </article>
    </main>
  );
}
