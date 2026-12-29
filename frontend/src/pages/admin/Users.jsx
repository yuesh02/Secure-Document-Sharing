import { useState } from "react";
import { toast } from "react-toastify";
import { Title, Modal, Badge, Table, State, Pager, Reload } from "../../components/SharedControls";
import { useData, date, message } from "../../api/useData";
import api from "../../api/apiClient";
import DeliveryReview from "./DeliveryReview";
export default function Users({ shops = false }) {
  const [page, setPage] = useState(0),
    [status, filter] = useState(shops ? "PENDING_APPROVAL" : ""),
    [role, setRole] = useState(shops ? "PRINT_SHOP" : ""),
    [search, find] = useState("");
  const [action, set] = useState(null),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const q = useData(
    "/admin/users?page=" +
      page +
      "&size=10" +
      (status ? "&status=" + status : "") +
      (role ? "&role=" + role : ""),
  );
  const rows = q.data?.content.filter((u) =>
    (u.name + " " + u.email).toLowerCase().includes(search.trim().toLowerCase()),
  );
  function choose(title, user, next) {
    fail("");
    set({ title, user, next });
  }
  async function submit(e) {
    e.preventDefault();
    const value = new FormData(e.currentTarget).get("value")?.trim();
    wait(true);
    fail("");
    try {
      if (action.next)
        await api.patch("/admin/users/" + action.user.id + "/status", { status: action.next });
      else if (action.user) {
        const { data } = await api.post("/admin/print-devices", {
          shopId: action.user.id,
          printer: value,
        });
        set({ title: "Workstation pairing", pair: data });
        return;
      } else await api.delete("/admin/print-devices/" + encodeURIComponent(value));
      toast.success(action.next ? "Account status updated" : "Device revoked");
      set(null);
      q.reload();
    } catch (err) {
      fail(message(err));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <Title
        title={shops ? "Print shops" : "Users"}
        detail={
          shops
            ? "Approve shops and manage their workstations."
            : "Review account access by role and status."
        }
      >
        <Reload query={q} />
      </Title>
      <section className="panel stack">
        {shops && (
          <div className="actions">
            <DeliveryReview />
            <button onClick={() => choose("Revoke device")}>Revoke device</button>
          </div>
        )}
        <div className="flex flex-wrap items-end gap-4">
          <label className="grow basis-52">
            Search this page
            <input
              value={search}
              type="search"
              placeholder="Name or email"
              onChange={(e) => find(e.target.value)}
            />
          </label>
          {!shops && (
            <label>
              Role
              <select
                value={role}
                onChange={(e) => {
                  setRole(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All roles</option>
                <option value="USER">Personal</option>
                <option value="PRINT_SHOP">Print shop</option>
                <option value="ADMIN">Administrator</option>
              </select>
            </label>
          )}
          <label>
            Status
            <select
              aria-label="Status"
              value={status}
              onChange={(e) => {
                filter(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All statuses</option>
              <option value="PENDING_APPROVAL">Awaiting approval</option>
              <option value="ACTIVE">Active</option>
              <option value="DISABLED">Disabled</option>
            </select>
          </label>
        </div>
        <State query={q} empty={!rows?.length && "No matching accounts. Try another status or name."}>
          <Table
            columns={["Account", "Joined", "Status", "Actions"]}
            rows={rows?.map((u) => [
              u.id,
              <>
                <strong>{u.name}</strong>
                <p className="muted">{u.email}</p>
                {!shops && <small>{u.role.replace("_", " ")}</small>}
              </>,
              date(u.createdAt),
              <Badge value={u.status} />,
              <div className="actions">
                {u.status !== "ACTIVE" && (
                  <button
                    className="primary"
                    title="Approve"
                    onClick={() =>
                      choose(u.status === "DISABLED" ? "Enable account" : "Approve shop", u, "ACTIVE")
                    }
                  >
                    {u.status === "DISABLED" ? "Enable" : "Approve"}
                  </button>
                )}
                {u.role !== "ADMIN" && u.status !== "DISABLED" && (
                  <button
                    onClick={() =>
                      choose(u.status === "ACTIVE" ? "Disable account" : "Reject shop", u, "DISABLED")
                    }
                  >
                    {u.status === "ACTIVE" ? "Disable" : "Reject"}
                  </button>
                )}
                {shops && u.status === "ACTIVE" && (
                  <button className="primary" onClick={() => choose("Register printer", u)}>
                    Register printer
                  </button>
                )}
              </div>,
            ])}
          />
        </State>
        <Pager page={page} data={q.data} setPage={setPage} />
      </section>
      {action && (
        <Modal title={action.title} busy={busy} close={() => set(null)}>
          {action.pair ? (
            <div className="stack">
              <p>Enter this one-time code in the Windows installer within five minutes.</p>
              <small>Device ID</small>
              <code>{action.pair.id}</code>
              <small>Pairing code</small>
              <code className="note">{action.pair.code}</code>
              <button className="primary" onClick={() => set(null)}>
                Done
              </button>
            </div>
          ) : (
            <form className="stack" onSubmit={submit}>
              {action.user && (
                <p>
                  {action.user.name} · {action.user.email}
                </p>
              )}
              {action.next ? (
                <p className="muted">
                  {action.next === "ACTIVE"
                    ? "Allow this account to sign in?"
                    : "This account will lose access to PrintShare."}
                </p>
              ) : action.user ? (
                <label>
                  Exact Windows printer name
                  <input name="value" required maxLength={255} />
                </label>
              ) : (
                <label>
                  Registered device ID
                  <input
                    name="value"
                    required
                    pattern="[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}"
                  />
                  <span className="muted">The workstation will lose access immediately.</span>
                </label>
              )}
              {error && <p role="alert">{error}</p>}
              <button disabled={busy} className="primary">
                {busy ? "Saving…" : action.title}
              </button>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
