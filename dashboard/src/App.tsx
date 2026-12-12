import { useEffect, useRef } from "react";
import { useReplay } from "./useReplay";
import { ReplayConsole } from "./ReplayConsole";
import { Methodology } from "./Methodology";

export function App() {
  const state = useReplay();
  const {
    report,
    error,
    clearError,
    loading,
    view,
    setView,
    light,
    setLight,
    upload,
    frame,
    load,
    importFile,
    download,
  } = state;
  const recovery = useRef<HTMLButtonElement>(null);
  const importButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (error && !loading) recovery.current?.focus();
  }, [error, loading]);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to replay
      </a>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="./">
            <img src="./favicon.svg" alt="" width="32" height="32" />
            <strong>Chronos</strong>
          </a>
          <nav className="workspace-nav" aria-label="Workspace">
            <button
              onClick={() => setView("replay")}
              aria-current={view === "replay" ? "page" : undefined}
            >
              Replay console
            </button>
            <button
              onClick={() => setView("methodology")}
              aria-current={view === "methodology" ? "page" : undefined}
            >
              Methodology
            </button>
          </nav>
          <div className="header-actions">
            <button
              onClick={() => setLight((current) => !current)}
              aria-label={
                light ? "Switch to dark theme" : "Switch to light theme"
              }
            >
              {light ? "Dark mode" : "Light mode"}
            </button>
            <a
              className="source-link"
              href="https://github.com/Shmy1234/Chronos"
              target="_blank"
              rel="noreferrer"
            >
              Source code <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        <div className="page-heading">
          <div>
            <p className="eyebrow section-kicker">Market microstructure lab</p>
            <h1>
              {view === "methodology"
                ? "Behind every fill."
                : "Every fill has an assumption."}
            </h1>
            <p className="page-description">
              {view === "methodology"
                ? "How Chronos models queues and checks that the market stays fixed."
                : "Compare three execution models on the same synthetic market and strategy."}
            </p>
          </div>
          <div className="page-actions">
            <input
              ref={upload}
              type="file"
              accept=".json,application/json"
              hidden
              aria-label="Import comparison report"
              onChange={(event) => void importFile(event)}
            />
            <button ref={importButton} onClick={() => upload.current?.click()}>
              Import report
            </button>
            <button disabled={!report || loading} onClick={download}>
              Export JSON <span aria-hidden="true">↓</span>
            </button>
          </div>
        </div>
        {error && !loading && (
          <div
            className={
              report
                ? "state-panel error-panel inline-error"
                : "state-panel error-panel"
            }
          >
            <div role="alert">
              <h2>We couldn't open this replay.</h2>
              <p>{error}</p>
              {report && <p>The previous report is still available.</p>}
            </div>
            <div className="page-actions">
              {report && (
                <button
                  ref={recovery}
                  onClick={() => {
                    clearError();
                    importButton.current?.focus();
                  }}
                >
                  Dismiss
                </button>
              )}
              <button
                ref={report ? undefined : recovery}
                className={report ? undefined : "primary"}
                onClick={() => void load()}
              >
                Reload sample
              </button>
            </div>
          </div>
        )}
        {view === "methodology" ? (
          <Methodology />
        ) : loading ? (
          <div role="status" className="state-panel">
            <span className="loader" aria-hidden="true" />
            <h2>Loading the replay</h2>
            <p>Reading market events and model results from the report.</p>
          </div>
        ) : report && frame ? (
          <ReplayConsole state={state} />
        ) : (
          !error && (
            <div className="state-panel">
              <p className="eyebrow">No events</p>
              <h2>A quiet market, for now.</h2>
              <p>
                Import a generated Chronos JSON report or reload the seeded
                sample.
              </p>
              <button className="primary" onClick={() => void load()}>
                Load sample
              </button>
            </div>
          )
        )}
        <footer>
          <strong>Chronos</strong>
          <span>Deterministic market replay</span>
          <span>Research demo · Synthetic data only</span>
        </footer>
      </main>
    </>
  );
}
