import { useReplay } from "./useReplay";
import { ReplayConsole } from "./ReplayConsole";
import { Methodology } from "./Methodology";

export function App() {
  const state = useReplay();
  const {
    report,
    error,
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

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to replay
      </a>
      <header className="topbar">
        <a className="brand" href="./">
          <img src="./favicon.svg" alt="" width="30" height="30" />
          <strong>CHRONOS</strong>
          <span className="brand-divider" />
          <span>Replay lab</span>
          <span className="version">v2 / replay lab</span>
        </a>
        <div className="header-actions">
          <span className="local-badge">
            <i />
            LOCAL SIMULATION
          </span>
          <button
            className="mobile-view-switch"
            onClick={() =>
              setView(view === "methodology" ? "replay" : "methodology")
            }
          >
            {view === "methodology" ? "Replay console" : "Methodology"}
          </button>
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
      </header>
      <div className="workspace">
        <aside className="sidebar">
          <div>
            <p className="nav-label">WORKSPACE</p>
            <nav aria-label="Workspace">
              <button
                className={view === "replay" ? "active" : ""}
                onClick={() => setView("replay")}
                aria-current={view === "replay" ? "page" : undefined}
              >
                <span aria-hidden="true">▤</span> Replay console
              </button>
              <button
                className={view === "methodology" ? "active" : ""}
                onClick={() => setView("methodology")}
                aria-current={view === "methodology" ? "page" : undefined}
              >
                <span aria-hidden="true">◇</span> Methodology
              </button>
            </nav>
            <div className="sidebar-note">
              <span className="eyebrow">THE EXPERIMENT</span>
              <p>
                One market.
                <br />
                Three execution realities.
              </p>
              <small>
                Same events. Same strategy.
                <br />
                Different fill assumptions.
              </small>
            </div>
          </div>
          <div className="sidebar-bottom">
            <span className="eyebrow">REPRODUCIBLE BY DESIGN</span>
            <p>
              Seeded input.
              <br />
              Deterministic matching.
              <br />
              Verifiable state.
            </p>
            <span className="reference-tag">
              {report?.engine === "native"
                ? "C++ matching engine"
                : "Python reference engine"}
            </span>
          </div>
        </aside>
        <main id="main">
          <div className="breadcrumbs">
            Workspace <span>/</span>{" "}
            {view === "methodology" ? "Methodology" : "Replay console"}
          </div>
          <div className="page-heading">
            <div>
              <div className="section-kicker">EXECUTION SENSITIVITY</div>
              <h1>
                {view === "methodology"
                  ? "Behind every fill."
                  : "Every fill has an assumption."}
              </h1>
              <p>
                Replay a synthetic market. See what changes when execution gets
                realistic.
              </p>
            </div>
            <div className="page-actions">
              <input
                ref={upload}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                tabIndex={-1}
                aria-label="Import comparison report"
                onChange={(event) => void importFile(event)}
              />
              <button onClick={() => upload.current?.click()}>
                Import report
              </button>
              <button
                className="primary"
                disabled={!report || loading || !!error}
                onClick={download}
              >
                Export JSON <span aria-hidden="true">↓</span>
              </button>
            </div>
          </div>
          {loading ? (
            <div role="status" className="state-panel">
              <span className="loader" />
              <h2>Loading the replay</h2>
              <p>Reading generated market events and comparison results.</p>
            </div>
          ) : error ? (
            <div role="alert" className="state-panel error-panel">
              <span className="eyebrow">REPORT UNAVAILABLE</span>
              <h2>We couldn't open this replay.</h2>
              <p>{error}</p>
              <button className="primary" onClick={() => void load()}>
                Reload sample
              </button>
            </div>
          ) : !report || !frame ? (
            <div className="state-panel">
              <span className="eyebrow">NO EVENTS</span>
              <h2>A quiet market, for now.</h2>
              <p>
                Import a generated Chronos JSON report or reload the seeded
                sample.
              </p>
              <button className="primary" onClick={() => void load()}>
                Load sample
              </button>
            </div>
          ) : view === "methodology" ? (
            <Methodology />
          ) : (
            <>
              <ReplayConsole state={state} />
            </>
          )}
          <footer>
            CHRONOS{" "}
            <span>Deterministic market replay / execution sensitivity</span>
            <span>Research demo · synthetic data only</span>
          </footer>
        </main>
      </div>
    </>
  );
}
