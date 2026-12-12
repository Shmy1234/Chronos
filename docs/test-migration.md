# Website test migration

This change retires the standalone browser interface. Browser-only layout, animation and DOM assertions no longer apply. The replacement tests below cover retained behavior on the supported platform. They do not establish one-for-one equivalence with every browser assertion.

The test-count exception requires owner approval, deletion of the exact original Git blob and a tracked replacement test. It never applies to an edited test or any other path. Run the regular test suite and the full guard before integration.

| Retired browser file | Required test | Behavior |
|---|---|---|
| `tests-browser/divergence.spec.ts` | `tests/test_desktop.py::test_equal_pnl_does_not_hide_fill_divergence` | Identify fill divergence even when PnL is equal. |
| `tests-browser/recovery.spec.ts` | `tests/test_desktop.py::test_desktop_app_async_large_log_cancel_and_error_recovery` | Cancel and retry a large asynchronous load in Tk. |
| `tests-browser/replay.spec.ts` | `tests/test_desktop.py::test_desktop_app_widget_playback_and_seek` | Drive playback and seek using the native desktop controls. |
