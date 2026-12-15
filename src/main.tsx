import { Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { App } from "./App";
import { Provider } from "./state/store";
import "./styles.css";

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="boot">
          <p className="wordmark">Fireside</p>
          <p>Something went wrong. Refresh the page to open the preview again.</p>
          <button type="button" className="btn btn-clay" onClick={() => window.location.reload()}>
            Refresh
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js");
  });
}

createRoot(document.getElementById("root")!).render(
  <Provider>
    <BrowserRouter>
      <div className="frame">
        <Boundary>
          <App />
        </Boundary>
      </div>
    </BrowserRouter>
  </Provider>,
);
