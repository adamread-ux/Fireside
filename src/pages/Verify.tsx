import { Link } from "react-router-dom";
import { IdCheck } from "../components/IdCheck";
import { IdBadge } from "../components/VerifiedBadge";
import { useTitle } from "../lib/useTitle";
import { useApp } from "../state/store";

export function Verify() {
  const { me, verifyId, skipId } = useApp();
  useTitle("ID check");

  return (
    <div className="page">
      <header className="topbar">
        <Link to="/profile" className="text-link">
          You
        </Link>
        <span className="top-title">ID check</span>
      </header>
      <div className="scroll join">
        {me?.idVerified ? (
          <div className="note ok" data-testid="id-verified">
            <IdBadge />
            <p>You’re ID verified. You can send messages. This beta used the stub, not a real identity provider.</p>
            <Link className="btn btn-clay" to="/chats">
              Back to chats
            </Link>
          </div>
        ) : (
          <IdCheck onVerified={() => void verifyId()} onLater={() => void skipId()} />
        )}
      </div>
    </div>
  );
}
