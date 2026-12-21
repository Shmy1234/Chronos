import os
import threading
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from chronos.log_io import LogError, read_log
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

PALETTE = {
    "background": "#15191D",
    "text": "#E4E9E9",
    "secondary": "#9EA9AD",
    "accent": "#64B69F",
    "accent_text": "#0E1215",
    "surface": "#1D252A",
    "divider": "#374247",
}
MODEL_COLORS: dict[str, str] = {
    "optimistic": "#64B69F",
    "realistic": "#E4E9E9",
    "pessimistic": "#D9A441",
}
MODEL_DASHES: dict[str, tuple[int, ...]] = {
    "optimistic": (),
    "realistic": (6, 3),
    "pessimistic": (2, 2),
}
EMPTY_TEXT = (
    "No events loaded. Choose Open CSV to replay an event log, "
    "or choose Sample to load the built-in simulated log."
)
UI_FONT = ("Segoe UI", 10)
MONO_FONT = ("Consolas", 10)
DEFAULT_INTERVAL_MS = 250
MAX_DESKTOP_EVENTS = 100_000
MAX_DESKTOP_ORDER_ID = 1_000_000


def desktop_report(path: Path, engine: str) -> ComparisonReport:
    limit = 8 * 1024 * 1024
    with path.open("rb") as stream:
        data = stream.read(limit + 1)
    if len(data) > limit:
        raise ValueError("Desktop files must be at most 8 MiB. Open a smaller sample.")
    text = data.decode("utf-8")
    if sum(bool(line) for line in text.splitlines()) > MAX_DESKTOP_EVENTS:
        raise ValueError("Desktop replay supports 100,000 events. Open a smaller sample.")
    try:
        events = read_log(text)
    except LogError as error:
        raise ValueError("Invalid Chronos CSV. Check event fields and timestamp order.") from error
    if any(event.order_id > MAX_DESKTOP_ORDER_ID for event in events):
        raise ValueError("Desktop order IDs must be at most 1,000,000. Remap sparse IDs.")
    return comparison_report(events, engine=engine)


def sample(engine: str) -> ComparisonReport:
    return comparison_report(read_log(FIXTURE), engine=engine)


def first_difference(report: ComparisonReport) -> int | None:
    for index, frame in enumerate(report["frames"]):
        outcomes = {(m["fills"], m["position"], m["pnl"]) for m in frame["models"]}
        if len(outcomes) > 1:
            return index
    return None


def chart_series(report: ComparisonReport) -> dict[str, list[int]]:
    series: dict[str, list[int]] = {}
    for frame in report["frames"]:
        for model in frame["models"]:
            series.setdefault(model["name"], []).append(model["pnl"])
    return series


def scale_series(
    series: dict[str, list[int]], width: int, height: int, pad: int = 12
) -> tuple[dict[str, list[tuple[float, float]]], float]:
    usable_w = max(1.0, float(width - 2 * pad))
    usable_h = max(1.0, float(height - 2 * pad))
    all_values = [val for values in series.values() for val in values]
    if not all_values:
        return {}, float(height) / 2.0
    low = min(0, *all_values)
    high = max(0, *all_values)
    span = float(high - low) if high != low else 1.0

    def to_y(val: int) -> float:
        return float(height - pad) - ((val - low) / span) * usable_h

    scaled: dict[str, list[tuple[float, float]]] = {}
    for name, values in series.items():
        denom = max(1, len(values) - 1)
        scaled[name] = [
            (float(pad) + (idx / denom) * usable_w, to_y(val)) for idx, val in enumerate(values)
        ]
    return scaled, to_y(0)


def index_from_x(x: float, count: int, width: int, pad: int = 12) -> int:
    if count <= 1:
        return 0
    usable_w = max(1.0, float(width - 2 * pad))
    ratio = max(0.0, min(1.0, (x - pad) / usable_w))
    return round(ratio * (count - 1))


class ReplayController:
    def __init__(self, report: ComparisonReport, interval_ms: int = DEFAULT_INTERVAL_MS) -> None:
        self.report = report
        self.index = 0
        self.playing = False
        self.interval_ms = interval_ms
        self.last_error: str | None = None

    @property
    def last_index(self) -> int:
        return max(0, len(self.report["frames"]) - 1)

    def seek(self, target: int) -> int:
        self.index = max(0, min(target, self.last_index))
        if self.index >= self.last_index:
            self.playing = False
        return self.index

    def toggle_play(self) -> bool:
        if not self.report["frames"]:
            self.playing = False
            return False
        if not self.playing and self.index >= self.last_index:
            self.index = 0
        self.playing = not self.playing
        return self.playing

    def step(self) -> bool:
        if not self.playing:
            return False
        if self.index < self.last_index:
            self.index += 1
            if self.index >= self.last_index:
                self.playing = False
            return True
        self.playing = False
        return False

    def load_report(self, loader: Callable[[], ComparisonReport]) -> bool:
        self.playing = False
        try:
            loaded = loader()
        except (OSError, ValueError) as error:
            self.last_error = str(error)
            return False
        self.report = loaded
        self.index = 0
        self.last_error = None
        return True


def screen(report: ComparisonReport, index: int) -> str:
    if not report["frames"]:
        return EMPTY_TEXT
    frame = report["frames"][index]
    lines = [
        f"SIMULATED    {report['engine']}    Event {frame['event_index']} / "
        f"{report['event_count']}    {frame['ts_ns']} ns",
        f"{frame['action']} #{frame['order_id']}    {frame['status']}",
        "",
        "Depth    price x quantity",
    ]
    for name, levels in (("Bids", frame["bids"]), ("Asks", frame["asks"])):
        lines.append(name + "   " + ("   ".join(f"{p} x {q}" for p, q in levels) or "-"))
    lines.extend(["", "Model             Fills    Position       P&L    Latency (ns)   Queue"])
    for model in frame["models"]:
        lines.append(
            f"{model['name']:<16}{model['fills']:>7}{model['position']:>12}"
            f"{model['pnl']:>10}{model['latency_ns']:>16}   {model['queue_rule']}"
        )
    lines.extend(["", "Recent matches    newest first"])
    lines.extend(
        f"Maker #{t['maker_id']}   {t['side']}   {t['qty']} @ {t['price']}" for t in frame["trades"]
    )
    return "\n".join(lines)


def mono_line(line: str, names: set[str]) -> bool:
    if line.startswith(("Bids", "Asks", "Maker #", "Model ")):
        return True
    return any(line.startswith(name) for name in names)


def apply_theme(root: "tk.Tk") -> None:
    colors = PALETTE
    style = ttk.Style(root)
    style.theme_use("clam")
    root.configure(background=colors["background"])
    style.configure(".", background=colors["background"], foreground=colors["text"], font=UI_FONT)
    style.configure("TFrame", background=colors["background"])
    style.configure("TLabel", background=colors["background"], foreground=colors["text"])
    style.configure("Status.TLabel", foreground=colors["secondary"])
    style.configure("TSeparator", background=colors["divider"])
    style.configure(
        "TButton",
        background=colors["surface"],
        foreground=colors["text"],
        bordercolor=colors["divider"],
        lightcolor=colors["surface"],
        darkcolor=colors["surface"],
        focuscolor=colors["accent"],
        padding=(6, 4),
    )
    style.map(
        "TButton",
        background=[("active", colors["divider"])],
        foreground=[("disabled", colors["secondary"])],
    )
    style.configure(
        "Accent.TButton",
        background=colors["accent"],
        foreground=colors["accent_text"],
        bordercolor=colors["accent"],
        lightcolor=colors["accent"],
        darkcolor=colors["accent"],
    )
    style.map(
        "Accent.TButton",
        background=[("active", "#7CC7B1")],
        foreground=[("disabled", colors["secondary"])],
    )
    style.configure(
        "Horizontal.TScale",
        background=colors["background"],
        troughcolor=colors["divider"],
        bordercolor=colors["divider"],
    )


@dataclass
class LoadTask:
    cancel_event: threading.Event
    done_event: threading.Event
    report: ComparisonReport | None = None
    error: str | None = None

    def cancel(self) -> None:
        self.cancel_event.set()

    @property
    def cancelled(self) -> bool:
        return self.cancel_event.is_set()

    @property
    def done(self) -> bool:
        return self.done_event.is_set()


def start_async_load(loader: Callable[[], ComparisonReport]) -> LoadTask:
    task = LoadTask(cancel_event=threading.Event(), done_event=threading.Event())

    def worker() -> None:
        try:
            loaded = loader()
        except (OSError, ValueError) as error:
            if not task.cancel_event.is_set():
                task.error = str(error)
        else:
            if not task.cancel_event.is_set():
                task.report = loaded
        finally:
            task.done_event.set()

    threading.Thread(target=worker, daemon=True).start()
    return task


class DesktopApp:
    def __init__(self, root: "tk.Tk", report: ComparisonReport, engine: str) -> None:
        self.root = root
        self.engine = engine
        self.controller = ReplayController(report)
        self._after_id: str | None = None
        self._poll_id: str | None = None
        self._load_task: LoadTask | None = None
        self._syncing_scale = False

        self.root.title("Chronos  |  Simulated replay")
        root.minsize(1040, 560)
        root.geometry("1100x700")
        apply_theme(root)
        bar = ttk.Frame(root, padding=(16, 12, 16, 8))
        bar.pack(fill="x")
        ttk.Button(bar, text="Open CSV", style="Accent.TButton", command=self.choose).pack(
            side="left"
        )
        ttk.Button(bar, text="Sample", command=self.load_sample).pack(side="left", padx=(6, 0))
        self.cancel_button = ttk.Button(
            bar, text="Cancel", command=self.cancel_load, state="disabled"
        )
        self.cancel_button.pack(side="left", padx=(6, 0))
        self.play_button = ttk.Button(bar, text="Play", command=self.toggle_play)
        self.play_button.pack(side="left", padx=(18, 0))
        self.previous = ttk.Button(
            bar, text="Previous", command=lambda: self.show(self.controller.index - 1)
        )
        self.following = ttk.Button(
            bar, text="Next", command=lambda: self.show(self.controller.index + 1)
        )
        self.previous.pack(side="left", padx=(6, 0))
        self.following.pack(side="left", padx=(6, 0))
        ttk.Button(bar, text="Final", command=lambda: self.show(self.controller.last_index)).pack(
            side="left", padx=(6, 0)
        )
        self.difference = ttk.Button(bar, text="First difference")
        self.difference.pack(side="left", padx=(6, 0))
        ttk.Separator(root).pack(fill="x")

        status_bar = ttk.Frame(root, padding=(16, 6))
        status_bar.pack(side="bottom", fill="x")
        self.status_label = ttk.Label(status_bar, text="", style="Status.TLabel")
        self.status_label.pack(side="left")
        ttk.Separator(root).pack(side="bottom", fill="x")

        seek_bar = ttk.Frame(root, padding=(16, 10, 16, 6))
        seek_bar.pack(fill="x")
        self.scale = ttk.Scale(seek_bar, from_=0, to=0, orient="horizontal", command=self._on_scale)
        self.scale.pack(side="left", expand=True, fill="x")

        self.canvas = tk.Canvas(
            root, height=140, bg=PALETTE["surface"], highlightthickness=0, borderwidth=0
        )
        self.canvas.pack(fill="x", padx=16, pady=(0, 8))
        self.canvas.bind("<Button-1>", self._on_canvas_click)
        self.canvas.bind("<Configure>", lambda _: self._draw_chart())

        self.view = tk.Text(
            root,
            width=90,
            height=22,
            padx=16,
            pady=12,
            bg=PALETTE["background"],
            fg=PALETTE["text"],
            font=UI_FONT,
            wrap="word",
            relief="flat",
            borderwidth=0,
            highlightthickness=0,
        )
        self.view.tag_configure("mono", font=MONO_FONT)
        self.view.pack(expand=True, fill="both")

        self.root.bind("<Left>", lambda _: self.show(self.controller.index - 1))
        self.root.bind("<Right>", lambda _: self.show(self.controller.index + 1))
        self.root.bind(
            "<space>",
            lambda event: None if isinstance(event.widget, ttk.Button) else self.toggle_play(),
        )
        self.root.bind("<Home>", lambda _: self.show(0))
        self.root.bind("<End>", lambda _: self.show(self.controller.last_index))
        self.reset()

    def _cancel_timer(self) -> None:
        if self._after_id is not None:
            self.root.after_cancel(self._after_id)
            self._after_id = None

    def _cancel_poll(self) -> None:
        if self._poll_id is not None:
            self.root.after_cancel(self._poll_id)
            self._poll_id = None

    def cancel_load(self) -> None:
        self._cancel_poll()
        if self._load_task is not None:
            self._load_task.cancel()
            self._load_task = None
        self.cancel_button.configure(state="disabled")
        self.controller.last_error = "Load cancelled"
        self.show(self.controller.index)

    def load_async(
        self,
        loader: Callable[[], ComparisonReport],
        label: str = "log",
        *,
        notify_error: bool = True,
    ) -> LoadTask:
        self._cancel_timer()
        self._cancel_poll()
        if self._load_task is not None:
            self._load_task.cancel()
        self.controller.playing = False
        self.play_button.configure(text="Play")
        self.cancel_button.configure(state="normal")
        self.status_label.configure(text=f"Loading {label}...")
        task = start_async_load(loader)
        self._load_task = task
        self._poll_id = self.root.after(25, lambda: self._poll_load(notify_error))
        return task

    def _poll_load(self, notify_error: bool) -> None:
        self._poll_id = None
        task = self._load_task
        if task is None or task.cancelled:
            self.cancel_button.configure(state="disabled")
            return
        if not task.done:
            self._poll_id = self.root.after(25, lambda: self._poll_load(notify_error))
            return
        self._load_task = None
        self.cancel_button.configure(state="disabled")
        if task.error is not None:
            self.controller.last_error = task.error
            if notify_error:
                messagebox.showerror("Cannot replay log", task.error)
            self.show(self.controller.index)
            return
        if task.report is not None:
            self.controller.report = task.report
            self.controller.index = 0
            self.controller.last_error = None
            self.reset()

    def _on_scale(self, raw: str) -> None:
        if not self._syncing_scale:
            self.show(round(float(raw)))

    def _on_canvas_click(self, event: "tk.Event[tk.Canvas]") -> None:
        width = max(1, self.canvas.winfo_width())
        count = len(self.controller.report["frames"])
        self.show(index_from_x(float(event.x), count, width))

    def _draw_chart(self) -> None:
        self.canvas.delete("all")
        width = max(200, self.canvas.winfo_width())
        height = max(80, self.canvas.winfo_height())
        series = chart_series(self.controller.report)
        scaled, zero_y = scale_series(series, width, height)
        self.canvas.create_line(
            12, zero_y, width - 12, zero_y, fill=PALETTE["divider"], dash=(3, 3)
        )
        for name, pts in scaled.items():
            color = MODEL_COLORS.get(name, "#e4e9e9")
            if len(pts) > 1:
                flat = [coord for pt in pts for coord in pt]
                dash = MODEL_DASHES.get(name, ())
                self.canvas.create_line(*flat, fill=color, width=2, dash=dash)
            elif len(pts) == 1:
                x, y = pts[0]
                self.canvas.create_oval(x - 3, y - 3, x + 3, y + 3, fill=color, outline="")
        self._draw_cursor()
        x_pos = 16
        for name, color in MODEL_COLORS.items():
            self.canvas.create_line(
                x_pos, 18, x_pos + 22, 18, fill=color, width=2, dash=MODEL_DASHES[name]
            )
            label = self.canvas.create_text(
                x_pos + 28, 10, text=name, fill=PALETTE["text"], anchor="nw", font=UI_FONT
            )
            x_pos = int(self.canvas.bbox(label)[2]) + 20

    def _draw_cursor(self) -> None:
        self.canvas.delete("cursor")
        height = max(80, self.canvas.winfo_height())
        width = max(200, self.canvas.winfo_width())
        count = len(self.controller.report["frames"])
        if count:
            denom = max(1, count - 1)
            cursor_x = 12.0 + (self.controller.index / denom) * max(1.0, float(width - 24))
            self.canvas.create_line(
                cursor_x, 8, cursor_x, height - 8, fill=PALETTE["text"], dash=(2, 2), tags="cursor"
            )

    def show(self, target: int) -> None:
        index = self.controller.seek(target)
        last = self.controller.last_index
        self.previous.configure(state="normal" if index else "disabled")
        self.following.configure(state="normal" if index < last else "disabled")
        self.play_button.configure(text="Pause" if self.controller.playing else "Play")
        self._syncing_scale = True
        self.scale.configure(to=last)
        self.scale.set(index)
        self._syncing_scale = False
        count = len(self.controller.report["frames"])
        status = f"Frame {index + 1} / {count}" if count else "Empty"
        if self.controller.last_error:
            status = f"{status}  |  Error: {self.controller.last_error}"
        self.status_label.configure(text=status)
        self.view.configure(state="normal")
        self.view.delete("1.0", "end")
        text = screen(self.controller.report, index)
        names = {
            model["name"]
            for frame in self.controller.report["frames"][:1]
            for model in frame["models"]
        }
        for number, line in enumerate(text.split(chr(10)), start=1):
            tags = ("mono",) if mono_line(line, names) else ()
            self.view.insert(f"{number}.0", line + chr(10), tags)
        self.view.configure(state="disabled")
        self._draw_cursor()

    def reset(self) -> None:
        self._cancel_timer()
        target = first_difference(self.controller.report)
        self.difference.configure(
            state="normal" if target is not None else "disabled",
            command=lambda: self.show(target or 0),
        )
        self._draw_chart()
        self.show(0)

    def toggle_play(self) -> None:
        self._cancel_timer()
        playing = self.controller.toggle_play()
        self.show(self.controller.index)
        if playing:
            self._after_id = self.root.after(self.controller.interval_ms, self._tick)

    def _tick(self) -> None:
        self._after_id = None
        if self.controller.step():
            self.show(self.controller.index)
            if self.controller.playing:
                self._after_id = self.root.after(self.controller.interval_ms, self._tick)
        else:
            self.show(self.controller.index)

    def load_sample(self) -> None:
        self._cancel_timer()
        self._cancel_poll()
        if self._load_task is not None:
            self._load_task.cancel()
            self._load_task = None
        self.cancel_button.configure(state="disabled")
        self.controller.load_report(lambda: sample(self.engine))
        self.reset()

    def choose(self) -> None:
        filename = filedialog.askopenfilename(title="Open event log")
        if not filename:
            return
        target = Path(filename)
        self.load_async(
            lambda: desktop_report(target, self.engine),
            label=target.name,
        )


def launch(path: Path | None, engine: str) -> None:
    if not HAS_TK:
        raise ValueError("desktop requires Python with Tk support")
    report = sample(engine) if path is None else desktop_report(path, engine)
    try:
        root = tk.Tk()
    except tk.TclError as error:
        raise ValueError(f"desktop display unavailable: {error}") from error
    app = DesktopApp(root, report, engine)
    if os.environ.get("CHRONOS_SMOKE_EXIT") == "1":
        root.update()
        if app.controller.last_index > 0:
            app.show(app.controller.last_index)
            app.show(0)
            app.play_button.invoke()
            if not app.controller.playing:
                raise RuntimeError("Playback did not start")
            app.play_button.invoke()
            if app.controller.playing:
                raise RuntimeError("Playback did not pause")
        app.load_sample()
        root.update()
        root.destroy()
        return
    root.mainloop()
