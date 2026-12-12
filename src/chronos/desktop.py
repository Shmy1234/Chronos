from pathlib import Path

from chronos.log_io import read_log
from chronos.report import ComparisonReport, comparison_report

try:
    import tkinter as tk
    from tkinter import filedialog, messagebox, ttk
except ImportError:
    HAS_TK = False
else:
    HAS_TK = True

FIXTURE = """0,A,1,S,101,2
0,A,2,S,101,4
1,A,3,S,100,1
2,M,4,B,4
3,X,2
4,X,2
"""


def sample(engine: str) -> ComparisonReport:
    return comparison_report(read_log(FIXTURE), engine=engine)


def first_difference(report: ComparisonReport) -> int | None:
    for index, frame in enumerate(report["frames"]):
        outcomes = {(m["fills"], m["position"], m["pnl"]) for m in frame["models"]}
        if len(outcomes) > 1:
            return index
    return None


def screen(report: ComparisonReport, index: int) -> str:
    if not report["frames"]:
        return "No events in this log."
    frame = report["frames"][index]
    lines = [
        f"SIMULATED    {report['engine']}    Event {frame['event_index']} / "
        f"{report['event_count']}    {frame['ts_ns']} ns",
        f"{frame['action']} #{frame['order_id']}    {frame['status']}",
        "",
        "DEPTH     price x quantity",
    ]
    for name, levels in (("Bids", frame["bids"]), ("Asks", frame["asks"])):
        lines.append(name + "   " + ("   ".join(f"{p} x {q}" for p, q in levels) or "-"))
    lines.extend(["", "MODEL             FILLS    POSITION       P&L    LATENCY (ns)   QUEUE"])
    for model in frame["models"]:
        lines.append(
            f"{model['name']:<16}{model['fills']:>7}{model['position']:>12}"
            f"{model['pnl']:>10}{model['latency_ns']:>16}   {model['queue_rule']}"
        )
    lines.extend(["", "RECENT MATCHES    newest first"])
    lines.extend(
        f"Maker #{t['maker_id']}   {t['side']}   {t['qty']} @ {t['price']}" for t in frame["trades"]
    )
    return "\n".join(lines)


def launch(path: Path | None, engine: str) -> None:
    if not HAS_TK:
        raise ValueError("desktop requires Python with Tk support")

    def load(source: Path | None) -> ComparisonReport:
        if source is None:
            return sample(engine)
        return comparison_report(read_log(source.read_text(encoding="utf-8")), engine=engine)

    report = load(path)
    try:
        root = tk.Tk()
    except tk.TclError as error:
        raise ValueError(f"desktop display unavailable: {error}") from error
    root.title("Chronos  |  Simulated replay")
    bar = ttk.Frame(root, padding=10)
    bar.pack(fill="x")
    view = tk.Text(
        root,
        width=90,
        height=28,
        padx=18,
        pady=14,
        bg="#15191d",
        fg="#e4e9e9",
        font="TkFixedFont",
        wrap="word",
    )
    view.pack(expand=True, fill="both")
    index = 0

    def show(target: int) -> None:
        nonlocal index
        last = len(report["frames"]) - 1
        index = max(0, min(target, last))
        previous.configure(state="normal" if index else "disabled")
        following.configure(state="normal" if index < last else "disabled")
        view.configure(state="normal")
        view.delete("1.0", "end")
        view.insert("1.0", screen(report, index))
        view.configure(state="disabled")

    def reset() -> None:
        target = first_difference(report)
        difference.configure(
            state="normal" if target is not None else "disabled", command=lambda: show(target or 0)
        )
        show(0)

    def choose() -> None:
        nonlocal report
        filename = filedialog.askopenfilename(title="Open event log")
        if filename:
            try:
                report = load(Path(filename))
            except (OSError, ValueError) as error:
                messagebox.showerror("Cannot replay log", str(error))
                return
            reset()

    ttk.Button(bar, text="Open CSV", command=choose).pack(side="left")
    previous = ttk.Button(bar, text="Previous", command=lambda: show(index - 1))
    following = ttk.Button(bar, text="Next", command=lambda: show(index + 1))
    previous.pack(side="left", padx=6)
    following.pack(side="left")
    ttk.Button(bar, text="Final", command=lambda: show(len(report["frames"]))).pack(side="left")
    difference = ttk.Button(bar, text="First difference")
    difference.pack(side="left", padx=6)
    root.bind("<Left>", lambda _: show(index - 1))
    root.bind("<Right>", lambda _: show(index + 1))
    reset()
    root.mainloop()
