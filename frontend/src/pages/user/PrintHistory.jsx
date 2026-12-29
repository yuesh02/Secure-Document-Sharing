import { Title } from "../../components/SharedControls";
import { Receipts } from "./UserDashboard";
export default function PrintHistory() {
  return <>
    <Title title="Print history" detail="Check delivery and deletion for each release. Sent to printer means the queue accepted the job. Confirm paper output with the shop." />
    <Receipts history />
  </>;
}
