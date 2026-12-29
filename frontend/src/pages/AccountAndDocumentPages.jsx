import { useState } from "react";
import { useAuth } from "../context/useAuth";
import { Title, Modal, Table, State, Pager, Badge, Reload } from "../components/SharedControls";
import { useData, message, date } from "../api/useData";
import api from "../api/apiClient";
export function AccountSettings() {
  const { user, logout } = useAuth();
  const [open, set] = useState(false),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  function preference(key, checked) {
    localStorage.setItem(key+":"+user.email,checked?"on":"off");
    window.dispatchEvent(new Event("approval-preferences"));
  }
  async function revoke() {
    wait(true);
    try {
      await api.post("/auth/sessions/revoke");
      logout();
    } catch (e) {
      fail(message(e));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <Title title="Account settings" detail="Manage access to your account." />
      <section className="panel stack max-w-2xl">
        <div className="between">
          <h2>{user.email}</h2>
          <Badge value={user.role} />
        </div>
        {user.role === "USER" && <div className="line stack">
          <h2>Notifications and privacy</h2>
          <p className="muted">These preferences apply to this account in this browser. Alerts appear while PrintShare is open.</p>
          <label><input type="checkbox" defaultChecked={localStorage.getItem("approvalAlerts:"+user.email)!=="off"}
            onChange={e=>preference("approvalAlerts", e.target.checked)} /> Show pending approval alerts</label>
          <label><input type="checkbox" defaultChecked={localStorage.getItem("alertDetails:"+user.email)==="on"}
            onChange={e=>preference("alertDetails", e.target.checked)} /> Include document and printer details in alerts</label>
        </div>}
        <div className="line stack">
          <p className="muted">
            Sign out on this browser or end all sessions if you used a shared computer.
          </p>
          <div className="actions">
            <button className="primary" onClick={logout}>
              Sign out
            </button>
            <button onClick={() => set(true)}>Sign out everywhere</button>
          </div>
        </div>
      </section>
      {open && (
        <Modal busy={busy} title="Sign out everywhere?" close={() => set(false)}>
          <p className="muted mb-4">You’ll need to sign in again on every device.</p>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="primary" onClick={revoke}>
            {busy ? "Signing out…" : "End all sessions"}
          </button>
        </Modal>
      )}
    </>
  );
}
export function DocumentRecords() {
  const [page, set] = useState(0),
    q = useData("/admin/documents?page=" + page + "&size=20");
  return (
    <>
      <Title
        title="Documents"
        detail="File details and retention status. Document contents stay private."
      >
        <Reload query={q} />
      </Title>
      <section className="panel stack">
        <State query={q} empty={!q.data?.content.length && "No documents found."}>
          <Table
            columns={["Document", "Owner", "Uploaded", "Size", "Status"]}
            rows={q.data?.content.map((d) => [
              d.id,
              d.filename,
              "#" + d.ownerId,
              date(d.uploadedAt),
              Math.ceil(d.sizeBytes / 1024) + " KB",
              <Badge value={d.deleted ? "Deleted" : "Active"} />,
            ])}
          />
        </State>
        <Pager page={page} setPage={set} data={q.data} />
      </section>
    </>
  );
}
