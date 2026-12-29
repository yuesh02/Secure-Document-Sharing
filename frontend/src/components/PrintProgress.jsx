import { CheckCircle2, Send, Printer, Trash2, AlertCircle, Clock, FileCheck2, ListOrdered, Monitor } from "lucide-react";

const exceptions = {
  REJECTED: "Rejected",
  EXPIRED: "Expired",
  FAILED: "Failed",
  OUTCOME_UNKNOWN: "Needs review",
  RESOLVED: "Review closed",
  REISSUE_REQUESTED: "Reissue requested",
  ACCESS_CLOSED: "Access closed",
  INSUFFICIENT_COPIES: "Not enough copies",
};

function ProgressTrack({ children, label }) {
  return <ol className="print-progress" aria-label={label}>{children}</ol>;
}

export function ShopProgress({ status, delivery = false }) {
  const issue = exceptions[status];
  const steps = delivery
    ? [[ListOrdered, "Queued"], [Monitor, "Agent"], [Printer, "Printer"]]
    : [[FileCheck2, "Requested"], [CheckCircle2, "Approval"], [Send, "Release"]];
  const [stage, label] = (delivery ? {
    QUEUED: [0, "Queued"],
    CLAIMED: [1, "Sending"],
    SPOOLED: [2, "Sent to printer"],
    EXPIRED: [1, "Queue expired"],
  } : {
    PENDING: [1, "Awaiting approval"],
    APPROVED: [1, "Approved"],
    RELEASED: [2, "Released to agent"],
    REJECTED: [1, "Rejected"],
  })[status] ?? (issue ? [2, issue] : [0, "Status unknown"]);
  return (
    <ProgressTrack label={delivery ? "Delivery progress" : "Request progress"}>
      {steps.map(([Icon, name], index) => {
        const active = index === stage;
        const warning = active && (issue || label === "Status unknown");
        const waiting = active && ["PENDING", "QUEUED", "CLAIMED"].includes(status);
        const Symbol = warning ? AlertCircle : waiting ? Clock : Icon;
        const state = warning ? "attention" : waiting ? "current" : index <= stage ? "done" : "";
        return (
          <li key={name} className={state} aria-current={active ? "step" : undefined}>
            <span><Symbol size={15} aria-hidden /></span>
            {active ? label : index === 1 && index < stage ? (delivery ? "Claimed" : "Approved") : name}
          </li>
        );
      })}
    </ProgressTrack>
  );
}

export default function PrintProgress({ status, cleanupComplete, accessClosed }) {
  const released = ["RELEASED", "CLAIMED", "SPOOLED", "OUTCOME_UNKNOWN", "RESOLVED", "REISSUE_REQUESTED"].includes(status);
  const approved = released || ["PREAUTHORIZED", "APPROVED", "QUEUED", "EXPIRED", "FAILED"].includes(status);
  const sent = status === "SPOOLED";
  const issue = exceptions[status];
  const steps = [
    [CheckCircle2, approved ? "Approved" : issue || "Awaiting approval", approved],
    [Send, released ? "Released" : status === "QUEUED" ? "Queued" : issue && approved ? issue : "Release", released],
    [Printer, sent ? "Sent to printer" : released ? issue || "Sending" : "Printer", sent],
    [Trash2, cleanupComplete ? "Deletion complete" : accessClosed ? "Deletion pending" : "Cleanup", !!cleanupComplete],
  ];
  return (
    <ProgressTrack label="Print progress">
      {steps.map(([Icon, label, done], index) => {
        const current = !done && (index === 0 || steps[index - 1][2]) && (index !== 3 || accessClosed);
        const warning = issue && label === issue;
        const Symbol = warning ? AlertCircle : current && index < 3 ? Clock : Icon;
        return (
          <li key={index} className={done ? "done" : warning ? "attention" : current ? "current" : ""}
            aria-current={current && !warning ? "step" : undefined}>
            <span><Symbol size={15} aria-hidden="true" /></span>
            {label}
          </li>
        );
      })}
    </ProgressTrack>
  );
}
